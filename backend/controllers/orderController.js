import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import complaintModel from "../models/complaintModel.js";
import storeModel from "../models/storeModel.js";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { isOpenNow, deliversTo } from "../utils/shops.js";
import { orderRef } from "../utils/mailer.js";
import { notify } from "../utils/notify.js";
import {
    round2, addNote, pushStatus, releaseOrderFunds, saveWithPoints, notifyShopOfNewOrder, notifyCustomer, markDelivered,
    newDeliveryCode,
} from "../utils/orders.js";
import {
    SERVICE_FEE, POINTS, WHOLE_NUMBER_UNITS, CUSTOMER_CANCELLABLE_STATUSES, CLOSED_ORDER_STATUSES,
} from "../config/constants.js";
import { initiateRefund, isRefundAccepted, isPaymentConfigured } from "./paymentController.js";
import { normalizePhone } from "../middleware/validator.js";

const CUSTOMER_POPULATE = [
    { path: 'store', select: 'storeName phone address' },
    { path: 'rider', select: 'name phone' },
];

const ADMIN_POPULATE = [
    { path: 'user', select: 'name email phone' },
    { path: 'store', select: 'storeName phone' },
    { path: 'rider', select: 'name' },
];

const getFees = (req, res) => {
    res.json({ success: true, serviceFee: SERVICE_FEE, pointValue: POINTS.VALUE_BDT, maxPointsShare: POINTS.MAX_DISCOUNT_SHARE });
};

// Places an order with one shop. Prices come from the shop's inventory, never from the client.
const placeOrder = asyncHandler(async (req, res) => {
    const { storeId, items, address, paymentMethod, usePoints, source, requestId } = req.body;

    // On a slow network the app may resend the same checkout after a timeout: answer with that order
    if (requestId) {
        const existing = await orderModel.findOne({ user: req.user._id, requestId });
        if (existing) return res.json({ success: true, message: "Order placed", order: existing });
    }

    const store = await storeModel.findOne({ _id: storeId, status: 'Active' });
    if (!store) throw new HttpError(404, "This shop is not available");
    // Shopkeepers can order from other shops; ordering from their own would only farm points and bonuses
    if (store.shopkeeper.equals(req.user._id)) throw new HttpError(400, "You can't order from your own shop");
    if (!isOpenNow(store)) throw new HttpError(409, `${store.storeName} is closed right now (open ${store.openTime}–${store.closeTime})`);
    if (!deliversTo(store, address.location)) throw new HttpError(409, `${store.storeName} doesn't deliver to your address. Choose a shop near you.`);

    const inventory = new Map(store.inventory.map(i => [i.product.toString(), i]));
    const products = await productModel.find({ _id: { $in: items.map(i => i.productId) } });
    const productById = new Map(products.map(p => [p._id.toString(), p]));

    const orderItems = items.map(({ productId, quantity, ifMissing }) => {
        const product = productById.get(productId);
        const stock = inventory.get(productId);
        if (!product || !stock || !stock.inStock) {
            throw new HttpError(409, `${product?.name || 'An item'} is not available at ${store.storeName}. Remove it and try again.`);
        }
        if (WHOLE_NUMBER_UNITS.includes(product.unit) && !Number.isInteger(quantity)) {
            throw new HttpError(400, `${product.name} is sold per ${product.unit}, so the quantity must be a whole number`);
        }
        return {
            product: product._id,
            name: product.name,
            nameBn: product.nameBn,
            image: product.image[0] || '',
            unit: product.unit,
            quantity,
            price: stock.price,
            lineTotal: round2(stock.price * quantity),
            ...(ifMissing && { ifMissing }),
        };
    });

    const itemsTotal = round2(orderItems.reduce((sum, i) => sum + i.lineTotal, 0));
    if (itemsTotal < store.minOrder) throw new HttpError(400, `${store.storeName} has a minimum order of ৳${store.minOrder}`);

    // The points are spent in the same transaction that saves the order (see saveWithPoints)
    let pointsUsed = 0;
    if (usePoints) {
        const user = await userModel.findById(req.user._id).select('points');
        pointsUsed = Math.min(user.points, Math.floor((itemsTotal * POINTS.MAX_DISCOUNT_SHARE) / POINTS.VALUE_BDT));
    }
    const pointsDiscount = round2(pointsUsed * POINTS.VALUE_BDT);

    const order = new orderModel({
        user: req.user._id,
        store: store._id,
        source,
        items: orderItems,
        itemsTotal,
        deliveryFee: store.deliveryFee,
        serviceFee: SERVICE_FEE,
        pointsUsed,
        pointsDiscount,
        totalAmount: round2(itemsTotal + store.deliveryFee + SERVICE_FEE - pointsDiscount),
        address,
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'Unpaid' : 'Pending',
        requestId,
        ifMissing: req.body.ifMissing,
        wantsPhoto: req.body.wantsPhoto,
        deliveryCode: newDeliveryCode(),
    });
    pushStatus(order, 'Pending');

    try {
        await saveWithPoints(order, -pointsUsed);
    } catch (error) {
        // Two copies of the same checkout arrived together: the other one created the order
        if (error.code === 11000 && requestId) {
            const existing = await orderModel.findOne({ user: req.user._id, requestId });
            if (existing) return res.json({ success: true, message: "Order placed", order: existing });
        }
        throw error;
    }

    // Online orders reach the shop only after the payment succeeds
    if (paymentMethod === 'COD') await notifyShopOfNewOrder(req, order);

    res.status(201).json({ success: true, message: "Order placed", order });
});

// User Order Data for Frontend
const userOrders = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = { user: req.user._id };

    const [orders, total] = await Promise.all([
        orderModel.find(filter).select('+deliveryCode').populate(CUSTOMER_POPULATE).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        orderModel.countDocuments(filter),
    ]);
    // Each order's reported problem, if any, so the order card can show its progress
    const complaints = await complaintModel.find({ order: { $in: orders.map(o => o._id) } })
        .select('order reason status shopReply adminNote refundAmount createdAt').lean();
    const byOrder = new Map(complaints.map(c => [c.order.toString(), c]));
    res.json({
        success: true,
        orders: orders.map(o => ({ ...o.toJSON(), complaint: byOrder.get(o._id.toString()) || null })),
        pagination: paginationMeta(total, pagination),
    });
});

const cancelOrder = asyncHandler(async (req, res) => {
    const order = await orderModel.findOne({ _id: req.body.orderId, user: req.user._id });
    if (!order || !CUSTOMER_CANCELLABLE_STATUSES.includes(order.status)) {
        throw new HttpError(400, "This order can no longer be cancelled");
    }

    const shopKnew = order.paymentMethod === 'COD' || order.paymentStatus === 'Paid';
    const points = releaseOrderFunds(order);
    pushStatus(order, 'Cancelled', 'Cancelled by customer');
    await saveWithPoints(order, points);

    if (shopKnew) {
        const store = await storeModel.findById(order.store).select('shopkeeper');
        await notify(req, store.shopkeeper, `Order ${orderRef(order)} was cancelled by the customer.`, 'order');
    }
    res.json({
        success: true,
        message: order.paymentStatus === 'Refund Due' ? "Order cancelled. Your payment will be refunded." : "Order cancelled",
        order,
    });
});

// --- Admin ---

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Admin filters. ?q matches a full order id, the customer's email or phone, or a shop name; each is
// an indexed lookup (order id, user email/phone, then orders by user or store), never a scan of orders.
const adminOrderFilter = async (query) => {
    const filter = {};
    if (query.status) filter.status = String(query.status);
    if (query.paymentStatus) filter.paymentStatus = String(query.paymentStatus);
    const q = String(query.q || '').trim().replace(/^#/, '');
    if (!q) return filter;
    if (/^[0-9a-f]{24}$/i.test(q)) return { ...filter, _id: q };
    // The short number shown everywhere ("#80956221") is the last 8 hex digits of the id
    if (/^[0-9a-f]{8}$/i.test(q)) {
        // shortcut: scans the last 90 days of orders (bounded by the _id index); add an indexed short-number field if this gets slow
        const since = mongoose.Types.ObjectId.createFromTime(Math.floor(Date.now() / 1000) - 90 * 24 * 3600);
        return { ...filter, _id: { $gte: since }, $expr: { $eq: [{ $toUpper: { $substrCP: [{ $toString: '$_id' }, 16, 8] } }, q.toUpperCase()] } };
    }
    const [users, stores] = await Promise.all([
        userModel.find({ $or: [{ email: q.toLowerCase() }, { phone: normalizePhone(q) }] }).select('_id').limit(20),
        storeModel.find({ storeName: new RegExp(escapeRegex(q), 'i') }).select('_id').limit(20),
    ]);
    return { ...filter, $or: [{ user: { $in: users.map(u => u._id) } }, { store: { $in: stores.map(s => s._id) } }] };
};

const allOrders = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = await adminOrderFilter(req.query);

    const [orders, total] = await Promise.all([
        orderModel.find(filter).populate(ADMIN_POPULATE).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        orderModel.countDocuments(filter),
    ]);
    res.json({ success: true, orders, pagination: paginationMeta(total, pagination) });
});

// Orders as CSV for accounting, with the same filters as the list. Rows are streamed from a cursor,
// so memory stays flat however many orders match.
// shortcut: capped at 50,000 rows per file; export month by month (or move to a reporting database) beyond that
const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const exportOrders = asyncHandler(async (req, res) => {
    const filter = await adminOrderFilter(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="khabari-orders-${new Date().toISOString().slice(0, 10)}.csv"`);
    // Byte-order mark so Excel opens Bangla text correctly
    res.write('\uFEFF' + ['Order', 'Placed', 'Status', 'Shop', 'Customer', 'Phone', 'Payment', 'Payment status', 'Items', 'Delivery fee', 'Service fee', 'Points discount', 'Total', 'Refund due', 'Delivered'].join(',') + '\n');
    const cursor = orderModel.find(filter).populate(ADMIN_POPULATE).sort({ createdAt: -1 }).limit(50_000).lean().cursor();
    for await (const o of cursor) {
        res.write([
            orderRef(o), o.createdAt?.toISOString(), o.status, o.store?.storeName, o.user?.name, o.address?.phone,
            o.paymentMethod, o.paymentStatus, o.itemsTotal, o.deliveryFee, o.serviceFee, o.pointsDiscount, o.totalAmount, o.refundDue,
            o.deliveredAt?.toISOString() || '',
        ].map(csvCell).join(',') + '\n');
    }
    res.end();
});

// Admin override, e.g. to cancel a stuck order or resolve a dispute
// Support actions only: the shop runs the normal flow. The admin can cancel an order (refund and points are
// settled) or close it as delivered when the customer can't give the code, always with a reason.
const adminUpdateStatus = asyncHandler(async (req, res) => {
    const { orderId, status, reason } = req.body;
    const order = await orderModel.findById(orderId);
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status === status) return res.json({ success: true, message: "No change", order });
    // Closing an order settles its money (bonus, points, refund), so reopening it would settle it twice
    if (CLOSED_ORDER_STATUSES.includes(order.status)) {
        throw new HttpError(400, "This order is closed and can't be changed");
    }

    if (status === 'Delivered') {
        order.shopNote = addNote(order.shopNote, `Closed by Khabari: ${reason}`);
        await markDelivered(req, order);
    } else {
        const points = releaseOrderFunds(order);
        pushStatus(order, status, `Khabari: ${reason}`);
        await saveWithPoints(order, points);
        await notifyCustomer(req, order, `Khabari cancelled your order ${orderRef(order)}: ${reason}`, { email: true });
    }
    res.json({ success: true, message: "Status updated", order });
});

// Admin processes a refund (initiating gateway refund if paid online via SSLCommerz, or recording it)
const markRefunded = asyncHandler(async (req, res) => {
    const found = await orderModel.findOne({ _id: req.body.orderId, refundDue: { $gt: 0 } });
    if (!found) throw new HttpError(400, "This order has no refund due");

    const amount = found.refundDue;
    const refundTransId = found.refundTransId || `r${found._id.toString().slice(-16)}${Date.now().toString(36)}`;

    // Claim the refund atomically, so a double click or a second admin can't send the money twice
    const order = await orderModel.findOneAndUpdate(
        { _id: found._id, refundDue: amount, __v: found.__v },
        { $set: { refundDue: 0, refundTransId }, $inc: { __v: 1 } },
        { returnDocument: 'after' },
    );
    if (!order) throw new HttpError(409, "This refund is already being processed");
    const giveBack = (set) => orderModel.updateOne({ _id: order._id }, { $inc: { refundDue: amount, __v: 1 }, $set: set });

    const done = { refundTransId: '' };
    let gatewayResult = null;

    // If order was paid online with bank transaction id, execute automated gateway refund
    if (order.paymentMethod === 'Online' && order.bankTranId && isPaymentConfigured()) {
        let result;
        try {
            result = await initiateRefund({
                bankTranId: order.bankTranId,
                amount,
                remarks: req.body.remarks || `Refund for order ${orderRef(order)}`,
                refundTransId,
            });
        } catch (error) {
            // Outcome unknown: keep refundTransId so a retry can't create a second refund
            await giveBack({ refundRemarks: addNote(order.refundRemarks, 'The gateway did not answer. Check the SSLCommerz panel before retrying.') });
            throw error;
        }
        if (!isRefundAccepted(result)) {
            await giveBack({ refundTransId: '' });
            throw new HttpError(502, `Gateway refund failed: ${result.errorReason || result.failedreason || result.APIConnect || 'Gateway rejected refund'}`);
        }
        done.refundRef = addNote(order.refundRef, result.refund_ref_id || result.trans_id || '');
        done.refundRemarks = addNote(order.refundRemarks, req.body.remarks || `Automated SSLCommerz refund of ৳${amount}`);
        gatewayResult = result;
    }

    // Money has moved: write the result without a version check so a concurrent edit can't hide it.
    // SSLCommerz "success" means it accepted the refund; the bank completes it later, so a gateway refund
    // is "Refund Processing" until utils/refundCheck.js sees it completed. A refund sent by hand is done.
    const ref = gatewayResult?.refund_ref_id;
    await orderModel.updateOne({ _id: order._id }, { $set: done, ...(ref && { $push: { refundChecks: { ref, amount } } }), $inc: { __v: 1 } });
    await orderModel.updateOne({ _id: order._id, paymentStatus: 'Refund Due' }, { $set: { paymentStatus: ref ? 'Refund Processing' : 'Refunded' } });
    const updated = await orderModel.findById(order._id);
    await notifyCustomer(req, updated, ref
        ? `A refund of ৳${amount} for order ${orderRef(updated)} has been sent. It usually reaches your account in a few working days.`
        : `৳${amount} for order ${orderRef(updated)} has been refunded.`, { email: true });
    res.json({ success: true, message: gatewayResult ? "Refund initiated with payment gateway" : "Refund recorded", order: updated, gateway: gatewayResult });
});

export { getFees, placeOrder, userOrders, cancelOrder, allOrders, exportOrders, adminUpdateStatus, markRefunded };
