import mongoose from 'mongoose';
import userModel from '../models/userModel.js';
import storeModel from '../models/storeModel.js';
import { notify } from './notify.js';
import HttpError from './httpError.js';
import { emails, orderRef } from './mailer.js';
import { POINTS, CLOSED_ORDER_STATUSES } from '../config/constants.js';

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
export const saveWithPoints = async (order, points) => {
    if (!points) return order.save();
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
    });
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
export const markDelivered = async (req, order) => {
    pushStatus(order, 'Delivered');
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'COD') {
        order.paymentStatus = 'Paid';
        order.paidAt = new Date();
        // Cash a rider collected is owed to the shop until settled
        order.cashSettled = !order.rider;
    }
    await saveWithPoints(order, order.totalAmount >= POINTS.ORDER_BONUS_MIN_AMOUNT ? POINTS.ORDER_BONUS : 0);
    await notifyCustomer(req, order, `Your order ${orderRef(order)} was delivered. Enjoy!`, { email: true });
};
