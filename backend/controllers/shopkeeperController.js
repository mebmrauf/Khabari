import crypto from "node:crypto";
import mongoose from "mongoose";
import { translateText } from "../../shared/messages.mjs";
import storeModel from "../models/storeModel.js";
import reviewModel from "../models/reviewModel.js";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";
import { khataCustomerModel, khataEntryModel } from "../models/khataModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { notify } from "../utils/notify.js";
import { uploadImages } from "../utils/uploadImages.js";
import { emails, orderRef } from "../utils/mailer.js";
import { publicStore } from "../utils/shops.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import {
    round2, pushStatus, recalculateTotals, applyItemChanges, checkDeliveryCode, notifyOnTheWay, releaseOrderFunds, saveWithPoints, notifyCustomer, markDelivered,
} from "../utils/orders.js";
import { CLOSED_ORDER_STATUSES } from "../config/constants.js";

const loadOwnStore = async (userId) => {
    const store = await storeModel.findOne({ shopkeeper: userId });
    if (!store) throw new HttpError(404, "Store not found");
    return store;
};

// Orders paid online only reach the shop once the payment has succeeded
const SHOP_VISIBLE = { $or: [{ paymentMethod: 'COD' }, { paymentStatus: { $in: ['Paid', 'Refund Due', 'Refund Processing', 'Refunded'] } }] };

const loadShopOrder = async (store, orderId) => {
    const order = await orderModel.findOne({ _id: orderId, store: store._id, ...SHOP_VISIBLE });
    if (!order) throw new HttpError(404, "Order not found");
    return order;
};

// --- Applying to become a partner shop ---

const toStoreFields = (body) => {
    const { lat, lng, street, area, city, ...rest } = body;
    const fields = { ...rest };
    if (street !== undefined || area !== undefined || city !== undefined) {
        fields.address = { street, area, city };
    }
    if (lat !== undefined && lng !== undefined) fields.location = { type: 'Point', coordinates: [lng, lat] };
    return fields;
};

// Any verified customer can apply. A rejected application can be corrected and sent again.
const applyForShop = asyncHandler(async (req, res) => {
    if (req.user.role !== 'user') throw new HttpError(400, "Shopkeepers and delivery riders can't apply for another shop");

    const existing = await storeModel.findOne({ shopkeeper: req.user._id });
    if (existing && existing.status !== 'Rejected') {
        throw new HttpError(409, existing.status === 'Pending' ? "Your application is already being reviewed" : "You already have a shop");
    }

    const photos = await uploadImages(req.files || [], 'khabari/shops');
    const fields = toStoreFields(req.body);
    if (photos.length) fields.photos = photos;

    let store;
    if (existing) {
        Object.assign(existing, fields, { status: 'Pending', rejectReason: '' });
        store = await existing.save();
    } else {
        store = await storeModel.create({ ...fields, shopkeeper: req.user._id, status: 'Pending' });
    }

    res.status(201).json({ success: true, message: "Application sent! We'll review it and email you within 2 working days.", store });
});

// The current user's shop or application, whatever its status
const getMyApplication = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ shopkeeper: req.user._id }).select('-inventory -riderInvites');
    res.json({ success: true, store });
});

// --- Shop dashboard ---

const getStore = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ shopkeeper: req.user._id })
        .populate('inventory.product', 'name nameBn unit image price category')
        .populate('riders', 'name email phone')
        .populate('riderInvites.user', 'name email');
    if (!store) throw new HttpError(404, "Store not found");

    // Drop entries whose catalogue product was deleted
    const inventory = store.inventory.filter(i => i.product);
    res.json({ success: true, store: { ...publicStore(store), status: store.status, nidNumber: store.nidNumber, tradeLicense: store.tradeLicense, inventory, riders: store.riders, riderInvites: store.riderInvites } });
});

const updateSettings = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const fields = toStoreFields(req.body);
    if (fields.address) fields.address = { ...store.address.toObject(), ...Object.fromEntries(Object.entries(fields.address).filter(([, v]) => v !== undefined)) };
    Object.assign(store, fields);
    await store.save();
    res.json({ success: true, message: "Shop settings saved", store: publicStore(store) });
});

// --- Inventory: catalogue products the shop sells, at its own prices ---

// Keeps the old price when it changes (see storeModel previousPrice)
const setPrice = (item, price) => {
    if (item.price === price) return;
    item.previousPrice = item.price;
    item.priceChangedAt = new Date();
    item.price = price;
};

const setInventoryItem = asyncHandler(async (req, res) => {
    const { productId, price, inStock } = req.body;
    if (!await productModel.exists({ _id: productId })) throw new HttpError(404, "Product not found in the catalogue");

    const store = await loadOwnStore(req.user._id);
    const item = store.inventory.find(i => i.product.toString() === productId);
    if (item) {
        setPrice(item, price);
        item.inStock = inStock;
    } else {
        store.inventory.push({ product: productId, price, inStock });
    }
    await store.save();
    res.json({ success: true, message: item ? "Price updated" : "Product added to your shop" });
});

// Update many prices at once (daily price changes)
const bulkUpdateInventory = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const byProduct = new Map(store.inventory.map(i => [i.product.toString(), i]));
    const known = new Set((await productModel.find({ _id: { $in: req.body.items.map(i => i.productId) } }).select('_id')).map(p => p._id.toString()));

    for (const { productId, price, inStock } of req.body.items) {
        if (!known.has(productId)) continue;
        const item = byProduct.get(productId);
        if (item) {
            setPrice(item, price);
            item.inStock = inStock;
        } else {
            store.inventory.push({ product: productId, price, inStock });
        }
    }
    await store.save();
    res.json({ success: true, message: "Prices saved" });
});

const removeInventoryItem = asyncHandler(async (req, res) => {
    const result = await storeModel.updateOne({ shopkeeper: req.user._id }, { $pull: { inventory: { product: req.body.productId } } });
    if (result.matchedCount === 0) throw new HttpError(404, "Store not found");
    res.json({ success: true, message: "Removed from your shop" });
});

// --- Riders: invited by the shop; they accept from their own account ---

const inviteRider = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    if (store.status !== 'Active') throw new HttpError(400, "Your shop must be approved before inviting riders");

    const rider = await userModel.findOne({ email: req.body.email });
    if (!rider) throw new HttpError(404, "No Khabari account uses that email. Ask them to sign up first.");
    if (rider._id.equals(req.user._id)) throw new HttpError(400, "You can deliver orders yourself without an invitation");
    if (!rider.emailVerified) throw new HttpError(400, "They need to verify their email before you can invite them");
    if (rider.role !== 'user') throw new HttpError(400, "This person is already a shopkeeper or a rider");
    if (store.riderInvites.some(i => i.user.equals(rider._id))) throw new HttpError(409, "You have already invited them");

    store.riderInvites.push({ user: rider._id });
    await store.save();
    await notify(req, rider._id, `${store.storeName} invited you to deliver their orders. Accept from your profile.`, 'rider');
    emails.riderInvite(rider, store);
    res.json({ success: true, message: `Invitation sent to ${rider.name}` });
});

// A new link replaces the old one, so a link sent to the wrong person can be stopped
const createRiderLink = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    if (store.status !== 'Active') throw new HttpError(400, "Your shop must be approved before inviting riders");
    const riderLink = { code: crypto.randomBytes(16).toString('hex'), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) };
    await storeModel.updateOne({ _id: store._id }, { $set: { riderLink } });
    res.json({ success: true, message: "New invite link ready", ...riderLink });
});

const cancelRiderInvite = asyncHandler(async (req, res) => {
    await storeModel.updateOne({ shopkeeper: req.user._id }, { $pull: { riderInvites: { user: req.body.riderId } } });
    res.json({ success: true, message: "Invitation cancelled" });
});

const removeRider = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    if (!store.riders.some(r => r.toString() === req.body.riderId)) throw new HttpError(404, "Rider not found");

    const active = await orderModel.exists({ rider: req.body.riderId, status: { $nin: CLOSED_ORDER_STATUSES } });
    if (active) throw new HttpError(409, "Reassign this rider's active orders first");

    store.riders.pull(req.body.riderId);
    await store.save();
    await userModel.updateOne({ _id: req.body.riderId }, { role: 'user', riderOf: null });
    await notify(req, req.body.riderId, `You are no longer a rider for ${store.storeName}.`, 'rider');
    res.json({ success: true, message: "Rider removed" });
});

// --- Orders ---

const getOrders = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = { store: store._id, ...SHOP_VISIBLE };
    if (req.query.status === 'active') filter.status = { $nin: CLOSED_ORDER_STATUSES };
    else if (req.query.status) filter.status = String(req.query.status);

    const [orders, total] = await Promise.all([
        orderModel.find(filter).populate('user', 'name').populate('rider', 'name')
            .sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        orderModel.countDocuments(filter),
    ]);
    res.json({ success: true, orders, pagination: paginationMeta(total, pagination) });
});

// An in-stock product from this shop's inventory, to replace an item that ran out
const replacementFinder = (store) => async (productId) => {
    const entry = store.inventory.find(i => i.product.toString() === productId && i.inStock);
    if (!entry) return null;
    const product = await productModel.findById(productId).select('name nameBn unit image');
    return product && { product, price: entry.price };
};

// Applies item changes and saves; returns whether the bill changed
const changeItems = async (store, order, changes) => {
    const before = order.totalAmount;
    await applyItemChanges(order, changes, replacementFinder(store));
    if (order.items.every(i => i.unavailable)) throw new HttpError(400, "If you can't supply any item, reject the order instead");
    const freedPoints = recalculateTotals(order);
    return { freedPoints, changed: changes.length > 0 || order.totalAmount !== before };
};

// Accept, optionally with items the shop can't supply, real weights or replacements (the total is recalculated)
const acceptOrder = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    if (order.status !== 'Pending') throw new HttpError(400, `This order is already ${order.status.toLowerCase()}`);

    // `unavailable` (product ids) is the older form of a change
    const unavailable = new Set(req.body.unavailable);
    const changes = [...order.items.flatMap((item, index) => unavailable.has(item.product.toString()) ? [{ index, unavailable: true }] : []), ...req.body.changes];
    const { freedPoints, changed } = await changeItems(store, order, changes);
    order.shopNote = req.body.note;
    pushStatus(order, 'Accepted', req.body.note);
    await saveWithPoints(order, freedPoints);

    await notifyCustomer(req, order, changed
        ? `${store.storeName} accepted your order ${orderRef(order)} with changes. New total ৳${order.totalAmount}.`
        : `${store.storeName} accepted your order ${orderRef(order)}.`,
        { email: changed });
    res.json({ success: true, message: "Order accepted", order });
});

// A photo of the items before packing, so the customer can see the fish or vegetables they're getting
const MAX_PACKING_PHOTOS = 3;
const addPackingPhoto = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    if (!['Accepted', 'Preparing'].includes(order.status)) throw new HttpError(400, "Photos can only be added before the order leaves the shop");
    if (!req.file) throw new HttpError(400, "Choose a photo");
    if (order.packingPhotos.length >= MAX_PACKING_PHOTOS) throw new HttpError(400, "This order already has 3 photos");
    const [photo] = await uploadImages([req.file], 'khabari/packing');
    // Conditional on the count, so two uploads at once can't go past the limit
    const updated = await orderModel.findOneAndUpdate(
        { _id: order._id, [`packingPhotos.${MAX_PACKING_PHOTOS - 1}`]: { $exists: false } },
        { $push: { packingPhotos: photo }, $inc: { __v: 1 } },
        { returnDocument: 'after' },
    );
    if (!updated) throw new HttpError(400, "This order already has 3 photos");
    await notifyCustomer(req, updated, `${store.storeName} sent a photo of your order ${orderRef(updated)}. If something looks wrong, call the shop now.`);
    res.json({ success: true, message: "Photo sent to the customer", order: updated });
});

// After weighing or finding an item out of stock while packing
const adjustOrder = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    if (!['Accepted', 'Preparing'].includes(order.status)) throw new HttpError(400, "Items can only be changed before the order leaves the shop");

    const { freedPoints } = await changeItems(store, order, req.body.changes);
    await saveWithPoints(order, freedPoints);
    await notifyCustomer(req, order, `${store.storeName} updated the items in your order ${orderRef(order)}. New total ৳${order.totalAmount}.`);
    res.json({ success: true, message: "Order updated", order });
});

const rejectOrder = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    if (order.status !== 'Pending') throw new HttpError(400, "Only new orders can be rejected");

    const points = releaseOrderFunds(order);
    pushStatus(order, 'Rejected', req.body.reason);
    order.shopNote = req.body.reason;
    await saveWithPoints(order, points);
    await notifyCustomer(req, order, `${store.storeName} couldn't take your order ${orderRef(order)}: ${req.body.reason}`, { email: true });
    res.json({ success: true, message: "Order rejected", order });
});

// riderId null means the shopkeeper delivers it personally
const assignRider = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    if (CLOSED_ORDER_STATUSES.includes(order.status) || order.status === 'Pending') {
        throw new HttpError(400, "Accept the order before assigning a rider");
    }

    const { riderId } = req.body;
    if (riderId && !store.riders.some(r => r.toString() === riderId)) throw new HttpError(400, "That rider doesn't deliver for your shop");

    order.rider = riderId;
    order.deliveryName = riderId ? '' : req.body.deliveryName ?? order.deliveryName;
    await order.save();
    if (riderId) await notify(req, riderId, `New delivery: order ${orderRef(order)} to ${order.address.area || order.address.city}.`, 'order');
    res.json({ success: true, message: riderId ? "Rider assigned" : order.deliveryName ? "Delivery person saved" : "You'll deliver this order yourself", order });
});

const ALLOWED_NEXT = {
    Accepted: ['Preparing', 'Out for Delivery'],
    Preparing: ['Out for Delivery'],
    'Out for Delivery': ['Delivered'],
};

const updateOrderStatus = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const order = await loadShopOrder(store, req.body.orderId);
    const { status } = req.body;
    if (!ALLOWED_NEXT[order.status]?.includes(status)) throw new HttpError(400, `Can't move an order from ${order.status} to ${status}`);

    if (status === 'Delivered') {
        // Only a shopkeeper delivering in person needs the code; a rider confirms their own deliveries
        await checkDeliveryCode(order, req.body.code);
        await markDelivered(req, order);
    } else {
        pushStatus(order, status);
        await order.save();
        if (status === 'Out for Delivery') await notifyOnTheWay(req, order, order.deliveryName || store.storeName);
        else await notifyCustomer(req, order, `Your order ${orderRef(order)} is now: ${status}`);
    }
    res.json({ success: true, message: `Order marked as ${status}`, order });
});

// --- Cash collected by riders ---

const cashSummary = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const unsettled = await orderModel.aggregate([
        { $match: { store: store._id, paymentMethod: 'COD', status: 'Delivered', cashSettled: false, rider: { $ne: null } } },
        { $group: { _id: '$rider', amount: { $sum: '$totalAmount' }, orders: { $sum: 1 } } },
    ]);
    const riders = await userModel.find({ _id: { $in: unsettled.map(u => u._id) } }).select('name');
    const names = new Map(riders.map(r => [r._id.toString(), r.name]));
    res.json({
        success: true,
        riders: unsettled.map(u => ({ riderId: u._id, name: names.get(u._id.toString()) || translateText('Former rider', req.lang), amount: round2(u.amount), orders: u.orders })),
    });
});

const settleCash = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const result = await orderModel.updateMany(
        { store: store._id, rider: req.body.riderId, paymentMethod: 'COD', status: 'Delivered', cashSettled: false },
        { cashSettled: true }
    );
    res.json({ success: true, message: `${result.modifiedCount} order(s) marked as settled` });
});

// --- Sales summary ---

const getStats = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const startOfToday = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date()) + 'T00:00:00+06:00');
    const weekAgo = new Date(startOfToday.getTime() - 6 * 86400000);

    // Delivered since a date. Orders delivered before deliveredAt existed fall back to updatedAt.
    const deliveredSince = (since) => ({
        store: store._id,
        status: 'Delivered',
        $or: [{ deliveredAt: { $gte: since } }, { deliveredAt: { $exists: false }, updatedAt: { $gte: since } }],
    });

    // Shop earnings = items + delivery fee (the service fee and points discount are the platform's)
    const sales = (since) => orderModel.aggregate([
        { $match: deliveredSince(since) },
        { $group: { _id: null, revenue: { $sum: { $add: ['$itemsTotal', '$deliveryFee'] } }, orders: { $sum: 1 } } },
    ]);
    const [today, week, pending, topItems] = await Promise.all([
        sales(startOfToday),
        sales(weekAgo),
        orderModel.countDocuments({ store: store._id, status: 'Pending', ...SHOP_VISIBLE }),
        orderModel.aggregate([
            { $match: deliveredSince(weekAgo) },
            { $unwind: '$items' },
            { $match: { 'items.unavailable': false } },
            { $group: { _id: '$items.name', quantity: { $sum: '$items.quantity' }, unit: { $first: '$items.unit' }, nameBn: { $first: '$items.nameBn' }, revenue: { $sum: '$items.lineTotal' } } },
            { $sort: { revenue: -1 } },
            { $limit: 5 },
        ]),
    ]);

    res.json({
        success: true,
        stats: {
            today: { revenue: round2(today[0]?.revenue || 0), orders: today[0]?.orders || 0 },
            week: { revenue: round2(week[0]?.revenue || 0), orders: week[0]?.orders || 0 },
            pendingOrders: pending,
            topItems: topItems.map(t => ({ name: t._id, nameBn: t.nameBn, quantity: round2(t.quantity), unit: t.unit, revenue: round2(t.revenue) })),
        },
    });
});

// --- Baki khata ---

const listKhata = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const customers = await khataCustomerModel.find({ store: store._id }).sort({ balance: -1, name: 1 });
    const totalDue = round2(customers.reduce((sum, c) => sum + Math.max(c.balance, 0), 0));
    res.json({ success: true, customers, totalDue });
});

const addKhataCustomer = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const { name, phone, email } = req.body;
    // Link to an app account only by an email that account has verified. Phone numbers aren't
    // verified (no SMS yet), so matching by phone would show a customer's debts to whoever typed
    // that number into their own profile.
    const linkedUser = email ? await userModel.findOne({ email, emailVerified: true }).select('_id') : null;
    if (email && !linkedUser) throw new HttpError(404, "No verified Khabari account uses that email. Leave it empty to add them anyway.");

    const customer = await khataCustomerModel.create({ store: store._id, name, phone, user: linkedUser?._id || null });
    res.status(201).json({ success: true, message: "Customer added", customer });
});

const getKhataEntries = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const customer = await khataCustomerModel.findOne({ _id: req.params.customerId, store: store._id });
    if (!customer) throw new HttpError(404, "Customer not found");
    const entries = await khataEntryModel.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(200);
    res.json({ success: true, customer, entries });
});

const addKhataEntry = asyncHandler(async (req, res) => {
    const store = await loadOwnStore(req.user._id);
    const { customerId, type, amount, note, requestId } = req.body;
    const change = type === 'credit' ? amount : -amount;

    // The entry and the balance change are saved together. On a slow network the app may resend the
    // same entry (same requestId); the unique index rejects the copy and the balance isn't changed twice.
    let customer;
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            customer = await khataCustomerModel.findOneAndUpdate(
                { _id: customerId, store: store._id },
                { $inc: { balance: change } },
                { returnDocument: 'after', session }
            );
            if (!customer) throw new HttpError(404, "Customer not found");
            await khataEntryModel.create([{ store: store._id, customer: customer._id, type, amount, note, requestId }], { session });
        });
    } catch (error) {
        if (error.code !== 11000) throw error;
        // Already recorded by the first attempt: answer as if this one succeeded
        customer = await khataCustomerModel.findOne({ _id: customerId, store: store._id });
        return res.json({ success: true, message: type === 'credit' ? "Credit recorded" : "Payment recorded", customer });
    } finally {
        await session.endSession();
    }

    if (customer.user) {
        await notify(req, customer.user, type === 'credit'
            ? `${store.storeName} added ৳${amount} to your baki. Balance: ৳${round2(customer.balance)}`
            : `${store.storeName} recorded your payment of ৳${amount}. Balance: ৳${round2(customer.balance)}`, 'store');
    }
    res.json({ success: true, message: type === 'credit' ? "Credit recorded" : "Payment recorded", customer });
});

// --- Reviews (by customers) ---

// Customers can review a shop they received a delivered order from; one review per customer
const reviewStore = asyncHandler(async (req, res) => {
    const { storeId, rating, comment } = req.body;

    const hasOrder = await orderModel.exists({ user: req.user._id, status: 'Delivered', store: storeId });
    if (!hasOrder) throw new HttpError(403, "You can only review shops you have received an order from");

    if (!await storeModel.exists({ _id: storeId })) throw new HttpError(404, "Store not found");

    // Returns the review as it was before (null for a first review), so the shop's totals change by the difference
    const saveReview = () => reviewModel.findOneAndUpdate(
        { store: storeId, user: req.user._id },
        { $set: { rating, comment } },
        { upsert: true, returnDocument: 'before' },
    );
    // A double tap on a first review makes two inserts race on the unique index; the retry is an edit
    const before = await saveReview().catch(error => {
        if (error.code === 11000) return saveReview();
        throw error;
    });
    const addSum = before ? rating - before.rating : rating;
    const addCount = before ? 0 : 1;
    const store = await storeModel.findOneAndUpdate({ _id: storeId }, [{
        $set: {
            ratingSum: { $add: [{ $ifNull: ['$ratingSum', 0] }, addSum] },
            reviewCount: { $add: [{ $ifNull: ['$reviewCount', 0] }, addCount] },
        },
    }, {
        $set: { rating: { $round: [{ $divide: ['$ratingSum', '$reviewCount'] }, 1] } },
    }], { returnDocument: 'after', updatePipeline: true }).select('rating');

    res.json({ success: true, message: "Thanks for your review!", rating: store.rating });
});

export {
    applyForShop, getMyApplication, getStore, updateSettings,
    setInventoryItem, bulkUpdateInventory, removeInventoryItem,
    inviteRider, createRiderLink, cancelRiderInvite, removeRider,
    getOrders, acceptOrder, adjustOrder, addPackingPhoto, rejectOrder, assignRider, updateOrderStatus,
    cashSummary, settleCash, getStats,
    listKhata, addKhataCustomer, getKhataEntries, addKhataEntry,
    reviewStore,
};
