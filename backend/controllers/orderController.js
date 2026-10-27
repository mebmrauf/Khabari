import orderModel from "../models/orderModel.js";
import productModel from "../models/productModel.js";
import storeModel from "../models/storeModel.js";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { isOpenNow, deliversTo } from "../utils/shops.js";
import { orderRef } from "../utils/mailer.js";
import { notify } from "../utils/notify.js";
import {
    round2, pushStatus, releaseOrderFunds, notifyShopOfNewOrder, notifyCustomer, markDelivered,
} from "../utils/orders.js";
import {
    SERVICE_FEE, POINTS, WHOLE_NUMBER_UNITS, CUSTOMER_CANCELLABLE_STATUSES,
} from "../config/constants.js";
import { initiateRefund, isPaymentConfigured } from "./paymentController.js";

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
    const { storeId, items, address, paymentMethod, usePoints, source } = req.body;

    const store = await storeModel.findOne({ _id: storeId, status: 'Active' });
    if (!store) throw new HttpError(404, "This shop is not available");
    if (!isOpenNow(store)) throw new HttpError(409, `${store.storeName} is closed right now (open ${store.openTime}–${store.closeTime})`);
    if (!deliversTo(store, address.location)) throw new HttpError(409, `${store.storeName} doesn't deliver to your address. Choose a shop near you.`);

    const inventory = new Map(store.inventory.map(i => [i.product.toString(), i]));
    const products = await productModel.find({ _id: { $in: items.map(i => i.productId) } });
    const productById = new Map(products.map(p => [p._id.toString(), p]));

    const orderItems = items.map(({ productId, quantity }) => {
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
        };
    });

    const itemsTotal = round2(orderItems.reduce((sum, i) => sum + i.lineTotal, 0));
    if (itemsTotal < store.minOrder) throw new HttpError(400, `${store.storeName} has a minimum order of ৳${store.minOrder}`);

    // Spend points atomically so they can't be used twice
    let pointsUsed = 0;
    if (usePoints) {
        const user = await userModel.findById(req.user._id).select('points');
        pointsUsed = Math.min(user.points, Math.floor((itemsTotal * POINTS.MAX_DISCOUNT_SHARE) / POINTS.VALUE_BDT));
        if (pointsUsed > 0) {
            const updated = await userModel.updateOne({ _id: req.user._id, points: { $gte: pointsUsed } }, { $inc: { points: -pointsUsed } });
            if (updated.modifiedCount === 0) pointsUsed = 0;
        }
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
    });
    pushStatus(order, 'Pending');

    try {
        await order.save();
    } catch (error) {
        if (pointsUsed) await userModel.updateOne({ _id: req.user._id }, { $inc: { points: pointsUsed } });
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
        orderModel.find(filter).populate(CUSTOMER_POPULATE).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        orderModel.countDocuments(filter),
    ]);
    res.json({ success: true, orders, pagination: paginationMeta(total, pagination) });
});

const cancelOrder = asyncHandler(async (req, res) => {
    const order = await orderModel.findOne({ _id: req.body.orderId, user: req.user._id });
    if (!order || !CUSTOMER_CANCELLABLE_STATUSES.includes(order.status)) {
        throw new HttpError(400, "This order can no longer be cancelled");
    }

    const shopKnew = order.paymentMethod === 'COD' || order.paymentStatus === 'Paid';
    await releaseOrderFunds(order);
    pushStatus(order, 'Cancelled', 'Cancelled by customer');
    await order.save();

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

const allOrders = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.paymentStatus) filter.paymentStatus = String(req.query.paymentStatus);

    const [orders, total] = await Promise.all([
        orderModel.find(filter).populate(ADMIN_POPULATE).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        orderModel.countDocuments(filter),
    ]);
    res.json({ success: true, orders, pagination: paginationMeta(total, pagination) });
});

// Admin override, e.g. to cancel a stuck order or resolve a dispute
const adminUpdateStatus = asyncHandler(async (req, res) => {
    const { orderId, status } = req.body;
    const order = await orderModel.findById(orderId);
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status === status) return res.json({ success: true, message: "No change", order });

    if (status === 'Delivered') {
        await markDelivered(req, order);
    } else {
        if (['Cancelled', 'Rejected'].includes(status)) await releaseOrderFunds(order);
        pushStatus(order, status, 'Updated by admin');
        await order.save();
        await notifyCustomer(req, order, `Your order ${orderRef(order)} is now: ${status}`, { email: true });
    }
    res.json({ success: true, message: "Status updated", order });
});

// Admin processes a refund (initiating gateway refund if paid online via SSLCommerz, or recording it)
const markRefunded = asyncHandler(async (req, res) => {
    const order = await orderModel.findOne({ _id: req.body.orderId, refundDue: { $gt: 0 } });
    if (!order) throw new HttpError(400, "This order has no refund due");

    const amount = order.refundDue;
    let gatewayResult = null;

    // If order was paid online with bank transaction id, execute automated gateway refund
    if (order.paymentMethod === 'Online' && order.bankTranId && isPaymentConfigured()) {
        const result = await initiateRefund({
            bankTranId: order.bankTranId,
            amount,
            remarks: req.body.remarks || `Refund for order ${orderRef(order)}`,
            orderId: order._id.toString(),
        });
        if (result.status === 'failed' || result.APIConnect === 'FAILED') {
            throw new HttpError(502, `Gateway refund failed: ${result.errorReason || result.failedreason || 'Gateway rejected refund'}`);
        }
        order.refundRef = result.refund_ref_id || result.trans_id || '';
        order.refundRemarks = req.body.remarks || 'Automated SSLCommerz refund';
        gatewayResult = result;
    }

    order.refundDue = 0;
    if (order.paymentStatus === 'Refund Due') order.paymentStatus = 'Refunded';
    await order.save();
    await notifyCustomer(req, order, `৳${amount} for order ${orderRef(order)} has been refunded.`, { email: true });
    res.json({ success: true, message: gatewayResult ? "Refund initiated with payment gateway" : "Refund recorded", order, gateway: gatewayResult });
});

export { getFees, placeOrder, userOrders, cancelOrder, allOrders, adminUpdateStatus, markRefunded };
