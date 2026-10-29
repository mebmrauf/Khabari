import mongoose from 'mongoose';
import crypto from 'crypto';
import userModel from '../models/userModel.js';
import orderModel from '../models/orderModel.js';
import ledgerModel from '../models/ledgerModel.js';
import storeModel from '../models/storeModel.js';
import { notify } from './notify.js';
import HttpError from './httpError.js';
import { emails, orderRef } from './mailer.js';
import { POINTS, CLOSED_ORDER_STATUSES, WEIGHED_UNITS, WEIGHT_VARIANCE } from '../config/constants.js';

export const round2 = (n) => Math.round(n * 100) / 100;

// Refund notes and references are a running history: a duplicate payment's bank transaction, a
// gateway that didn't answer and each refund's reference all stay on the order for support.
export const addNote = (existing, note) => (existing ? `${existing}; ${note}` : note);

export const pushStatus = (order, status, note = '') => {
    order.status = status;
    order.statusHistory.push({ status, at: new Date(), note });
};

// Saves the order and moves the customer's points (positive: give back, negative: spend) in one
// transaction, so a crash or a conflicting save between the two can't lose or double points.
// `alsoInTransaction(session)` runs other writes that must happen together with the save (ledger entries)
export const saveWithPoints = async (order, points, alsoInTransaction) => {
    if (!points && !alsoInTransaction) return order.save();
    // connection.transaction() also resets the document if MongoDB retries the transaction
    await mongoose.connection.transaction(async (session) => {
        const spend = points < 0;
        const result = await userModel.updateOne(
            { _id: order.user, ...(spend && { points: { $gte: -points } }) },
            { $inc: { points } },
            { session },
        );
        if (spend && result.modifiedCount === 0) throw new HttpError(409, "Your points balance changed. Please try again.");
        await order.save({ session });
        if (alsoInTransaction) await alsoInTransaction(session);
    });
};

// Adds a ledger entry and moves the shop's balance with it (inside the caller's transaction)
export const ledgerWrite = (entry) => async (session) => {
    await ledgerModel.create([{ ...entry, amount: round2(entry.amount) }], { session });
    await storeModel.updateOne({ _id: entry.store }, { $inc: { balance: round2(entry.amount) } }, { session });
};

// The shop earns the items and its delivery fee; Khabari keeps the service fee and pays for points discounts.
// Online, Khabari collected everything and owes the shop its share; cash, the shop collected everything and
// owes Khabari the rest (negative when a points discount was bigger than the service fee).
export const orderLedgerAmount = (order) => {
    const shopShare = order.itemsTotal + order.deliveryFee;
    return order.paymentMethod === 'Online' ? shopShare : shopShare - order.totalAmount;
};

// Recomputes totals after items were marked unavailable. The points discount may not exceed
// its share of the new items total; returns the excess points to pass to saveWithPoints.
export const recalculateTotals = (order) => {
    let freedPoints = 0;
    const itemsTotal = round2(order.items.filter(i => !i.unavailable).reduce((sum, i) => sum + i.lineTotal, 0));
    const maxDiscount = round2(itemsTotal * POINTS.MAX_DISCOUNT_SHARE);
    if (order.pointsDiscount > maxDiscount) {
        const keepPoints = Math.floor(maxDiscount / POINTS.VALUE_BDT);
        freedPoints = Math.max(0, order.pointsUsed - keepPoints);
        order.pointsUsed = keepPoints;
        order.pointsDiscount = round2(keepPoints * POINTS.VALUE_BDT);
    }
    const previousTotal = order.totalAmount;
    order.itemsTotal = itemsTotal;
    order.totalAmount = round2(itemsTotal + order.deliveryFee + order.serviceFee - order.pointsDiscount);

    // Money already paid online for items that won't be delivered must be refunded
    if (order.paymentStatus === 'Paid' && order.totalAmount < previousTotal) {
        order.refundDue = round2(order.refundDue + previousTotal - order.totalAmount);
    }
    return freedPoints;
};

const round3 = (n) => Math.round(n * 1000) / 1000;

// Applies a shop's item changes: can't supply, the real weight (within WEIGHT_VARIANCE of what was ordered),
// or a replacement product. `findReplacement(productId)` returns { product, price } from the shop's stock.
// A replacement never costs more than the item it replaces, and an order paid online never costs more
// than was paid (there is nothing to collect the difference with). Call recalculateTotals afterwards.
export const applyItemChanges = async (order, changes, findReplacement) => {
    for (const change of changes) {
        const item = order.items[change.index];
        if (!item) throw new HttpError(400, "That item isn't in this order");
        // An item already marked missing has been taken off the bill (and refunded if paid); it stays off
        if (item.unavailable) continue;
        item.orderedQuantity ??= item.quantity;
        item.orderedLineTotal ??= item.lineTotal;
        if (change.unavailable) {
            item.unavailable = true;
            continue;
        }
        if (change.replaceWith) {
            if ((item.ifMissing || order.ifMissing) === 'remove') throw new HttpError(400, "The customer asked to remove missing items, not replace them");
            if (item.replacedFrom) throw new HttpError(400, "This item was already replaced");
            const replacement = await findReplacement(change.replaceWith);
            if (!replacement || replacement.product.unit !== item.unit || replacement.product._id.equals(item.product)) {
                throw new HttpError(400, "Pick another in-stock product sold in the same unit");
            }
            item.replacedFrom = item.name;
            item.product = replacement.product._id;
            item.name = replacement.product.name;
            item.nameBn = replacement.product.nameBn || '';
            item.image = replacement.product.image?.[0] || '';
            item.price = replacement.price;
        }
        if (change.quantity !== undefined) {
            if (!WEIGHED_UNITS.includes(item.unit)) throw new HttpError(400, "Only items sold by weight or volume can be re-weighed");
            const ordered = item.orderedQuantity;
            if (change.quantity < ordered * (1 - WEIGHT_VARIANCE) - 1e-9 || change.quantity > ordered * (1 + WEIGHT_VARIANCE) + 1e-9) {
                throw new HttpError(400, "The weight must be within 10% of what was ordered");
            }
            item.quantity = round3(change.quantity);
        }
        // A replacement costs at most what the original would have at this weight; online, at most what was paid
        let cap = Infinity;
        if (item.replacedFrom) cap = round2((item.orderedLineTotal / item.orderedQuantity) * item.quantity);
        if (order.paymentMethod === 'Online') cap = Math.min(cap, item.orderedLineTotal);
        item.lineTotal = Math.min(round2(item.price * item.quantity), cap);
    }
};

// Undo the money side of an order that won't be delivered (cancelled or rejected).
// Returns the points to pass to saveWithPoints; 0 if they were already returned.
export const releaseOrderFunds = (order) => {
    // Orders closed before pointsReturned existed already got their points back when they closed
    const alreadyReturned = order.pointsReturned || CLOSED_ORDER_STATUSES.includes(order.status);
    const points = alreadyReturned ? 0 : order.pointsUsed;
    order.pointsReturned = true;
    if (order.paymentStatus === 'Paid') {
        order.paymentStatus = 'Refund Due';
        // Add to, not replace, a partial refund still owed for items the shop couldn't supply
        order.refundDue = round2(order.refundDue + order.totalAmount);
    } else if (order.paymentStatus === 'Pending') {
        order.paymentStatus = 'Failed';
    }
    return points;
};

// An order becomes visible to the shop once it's cash on delivery or paid online
export const isVisibleToShop = (order) => order.paymentMethod === 'COD' || ['Paid', 'Refund Due', 'Refund Processing', 'Refunded'].includes(order.paymentStatus);

export const notifyShopOfNewOrder = async (req, order) => {
    const store = await storeModel.findById(order.store).select('storeName shopkeeper');
    const shopkeeper = await userModel.findById(store.shopkeeper).select('name email preferredLanguage');
    await notify(req, shopkeeper._id, `New order ${orderRef(order)}: ${order.items.length} item(s), ৳${order.totalAmount}`, 'order');
    req.app.get('io')?.to(shopkeeper._id.toString()).emit('shopOrder', { orderId: order._id });
    emails.newOrderForShop(shopkeeper, store, order);
};

export const notifyCustomer = async (req, order, message, { email = false } = {}) => {
    await notify(req, order.user, message, 'order');
    if (email) {
        const user = await userModel.findById(order.user).select('name email preferredLanguage');
        if (user) emails.orderUpdate(user, order, message);
    }
};

// Shared by shop and rider: closes a delivered order and settles the money side
export const newDeliveryCode = () => String(crypto.randomInt(1000, 10000));
const MAX_CODE_ATTEMPTS = 5;

// Whoever delivers enters the customer's code, so an order can't be marked delivered without reaching them.
// Orders placed before delivery codes existed have none and skip the check.
export const checkDeliveryCode = async (order, code) => {
    const saved = await orderModel.findById(order._id).select('+deliveryCode codeAttempts').lean();
    if (!saved?.deliveryCode) return;
    if (saved.codeAttempts >= MAX_CODE_ATTEMPTS) throw new HttpError(429, "Too many wrong codes. Ask the customer to call Khabari support.");
    const entered = String(code || '').trim();
    // A missing code doesn't use up an attempt; only wrong guesses do
    if (!entered) throw new HttpError(400, "Ask the customer for their delivery code");
    if (entered !== saved.deliveryCode) {
        await orderModel.updateOne({ _id: order._id }, { $inc: { codeAttempts: 1 } });
        throw new HttpError(400, "That isn't the customer's delivery code");
    }
};

// Tells the customer their order left the shop, with the code to give at the door
export const notifyOnTheWay = async (req, order, who) => {
    const saved = await orderModel.findById(order._id).select('+deliveryCode').lean();
    const base = `${who} is on the way with your order ${orderRef(order)}.`;
    await notifyCustomer(req, order, saved?.deliveryCode ? `${base} Your delivery code is ${saved.deliveryCode}.` : base);
};

// Median minutes from order (or payment) to delivery over the shop's last 30 deliveries, shown once there are 5
const recordDeliveryTime = (order) => {
    const minutes = Math.round((order.deliveredAt - (order.paidAt && order.paymentMethod === 'Online' ? order.paidAt : order.createdAt)) / 60000);
    if (!(minutes > 0 && minutes < 24 * 60)) return Promise.resolve();
    return storeModel.updateOne({ _id: order.store }, [
        { $set: { deliveryMinutes: { $slice: [{ $concatArrays: [{ $ifNull: ['$deliveryMinutes', []] }, [minutes]] }, -30] } } },
        { $set: { usualDeliveryMinutes: { $cond: [{ $gte: [{ $size: '$deliveryMinutes' }, 5] },
            { $arrayElemAt: [{ $sortArray: { input: '$deliveryMinutes', sortBy: 1 } }, { $floor: { $divide: [{ $size: '$deliveryMinutes' }, 2] } }] }, null] } } },
    ]).catch(error => console.error('Recording delivery time failed:', error.message));
};

export const markDelivered = async (req, order) => {
    pushStatus(order, 'Delivered');
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'COD') {
        order.paymentStatus = 'Paid';
        order.paidAt = new Date();
        // Cash a rider collected is owed to the shop until settled
        order.cashSettled = !order.rider;
    }
    await saveWithPoints(order, order.totalAmount >= POINTS.ORDER_BONUS_MIN_AMOUNT ? POINTS.ORDER_BONUS : 0,
        ledgerWrite({ store: order.store, kind: 'order', order: order._id, amount: orderLedgerAmount(order), note: `Order ${orderRef(order)}` }));
    await recordDeliveryTime(order);
    await notifyCustomer(req, order, `Your order ${orderRef(order)} was delivered. Enjoy!`, { email: true });
};
