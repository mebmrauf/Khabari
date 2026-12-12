import mongoose from "mongoose";
import complaintModel from "../models/complaintModel.js";
import orderModel from "../models/orderModel.js";
import storeModel from "../models/storeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { uploadImages } from "../utils/uploadImages.js";
import { notify } from "../utils/notify.js";
import { round2, ledgerWrite } from "../utils/orders.js";
import { orderRef } from "../utils/mailer.js";
import { COMPLAINT_WINDOW_HOURS, COMPLAINT_STATUSES } from "../config/constants.js";

const UNSETTLED = ['Open', 'Shop replied'];
const PAID = ['Paid', 'Refund Due', 'Refund Processing', 'Refunded'];

// Customer: report a problem with a delivered order, with an optional photo
const createComplaint = asyncHandler(async (req, res) => {
    const order = await orderModel.findOne({ _id: req.body.orderId, user: req.user._id });
    if (!order || order.status !== 'Delivered') throw new HttpError(400, "Problems can be reported on delivered orders only");
    const deliveredAt = order.deliveredAt || order.updatedAt;
    if (Date.now() - deliveredAt.getTime() > COMPLAINT_WINDOW_HOURS * 3600_000) {
        throw new HttpError(400, "Problems can be reported within 24 hours of delivery");
    }
    if (order.paymentMethod === 'COD' && !req.body.refundTo) throw new HttpError(400, "Add a bKash or Nagad number for a refund");
    if (await complaintModel.exists({ order: order._id })) throw new HttpError(409, "A problem was already reported for this order");

    const [photo = ''] = await uploadImages(req.file ? [req.file] : [], 'khabari/complaints');
    let complaint;
    try {
        complaint = await complaintModel.create({
            order: order._id, user: req.user._id, store: order.store,
            reason: req.body.reason, note: req.body.note, photo, refundTo: req.body.refundTo || '',
        });
    } catch (error) {
        if (error.code === 11000) throw new HttpError(409, "A problem was already reported for this order");
        throw error;
    }
    const store = await storeModel.findById(order.store).select('shopkeeper');
    if (store) await notify(req, store.shopkeeper, `A customer reported a problem with order ${orderRef(order)}. Please reply within an hour.`, 'order');
    res.json({ success: true, message: "Problem reported. The shop will reply soon.", complaint });
});

// Closes a complaint and, with an amount, owes it to the customer through the normal refund flow.
// The complaint is claimed and the order updated in one transaction, so a double click can't refund twice.
const settle = async (req, complaintId, scope, { amount, reply, by }) => {
    let complaint;
    await mongoose.connection.transaction(async (session) => {
        const found = await complaintModel.findOne({ _id: complaintId, ...scope }).session(session);
        if (!found) throw new HttpError(404, "Complaint not found");
        if (!UNSETTLED.includes(found.status)) throw new HttpError(409, "This complaint is already closed");
        const order = await orderModel.findById(found.order).select('totalAmount paymentMethod').session(session);
        if (amount > order.totalAmount) throw new HttpError(400, `The refund can't be more than the order total (৳${order.totalAmount})`);

        complaint = await complaintModel.findOneAndUpdate(
            { _id: found._id, status: { $in: UNSETTLED } },
            { $set: {
                status: amount > 0 ? 'Resolved' : 'Rejected', refundAmount: round2(amount), resolvedBy: by, resolvedAt: new Date(),
                ...(by === 'shop' ? { shopReply: reply, shopRespondedAt: new Date() } : { adminNote: reply }),
            } },
            { returnDocument: 'after', session },
        );
        if (!complaint) throw new HttpError(409, "This complaint is already closed");
        if (amount > 0) {
            const note = order.paymentMethod === 'COD'
                ? `Complaint refund ৳${round2(amount)}: send to ${found.refundTo} by bKash/Nagad`
                : `Complaint refund ৳${round2(amount)}`;
            // Pipeline update: adds to whatever is already owed and keeps the earlier refund notes
            await orderModel.updateOne({ _id: order._id }, [{ $set: {
                refundDue: { $round: [{ $add: ['$refundDue', amount] }, 2] },
                paymentStatus: { $cond: [{ $in: ['$paymentStatus', PAID] }, 'Refund Due', '$paymentStatus'] },
                refundRemarks: { $cond: [{ $eq: ['$refundRemarks', ''] }, note, { $concat: ['$refundRemarks', '; ', note] }] },
                __v: { $add: ['$__v', 1] },
            } }], { session });
            // The shop sold the faulty items, so the refund comes out of its balance
            await ledgerWrite({ store: found.store, kind: 'complaint', complaint: found._id, order: order._id, amount: -amount,
                note: `Complaint refund, order ${orderRef(order)}` })(session);
        }
    });
    const order = await orderModel.findById(complaint.order).select('_id');
    await notify(req, complaint.user, amount > 0
        ? `Your complaint about order ${orderRef(order)} was accepted: ৳${complaint.refundAmount} will be refunded.`
        : `Your complaint about order ${orderRef(order)} was closed without a refund.`, 'order');
    return complaint;
};

// Customer's complaints are returned with their orders (orderController.userOrders)

// Shop: complaints about its orders, unsettled first
const shopComplaints = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ shopkeeper: req.user._id }).select('_id');
    if (!store) throw new HttpError(404, "Store not found");
    const pagination = getPagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = { store: store._id, ...(req.query.status === 'open' && { status: 'Open' }) };
    const [complaints, total] = await Promise.all([
        complaintModel.find(filter).populate('order', 'items totalAmount paymentMethod deliveredAt address.fullName address.phone')
            .sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
        complaintModel.countDocuments(filter),
    ]);
    res.json({ success: true, complaints, pagination: paginationMeta(total, pagination) });
});

// Shop: refund now (amount > 0), or reply without a refund and let the admin decide
const shopReply = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ shopkeeper: req.user._id }).select('_id storeName');
    if (!store) throw new HttpError(404, "Store not found");
    const { complaintId, reply, refundAmount } = req.body;
    if (refundAmount > 0) {
        const complaint = await settle(req, complaintId, { store: store._id }, { amount: refundAmount, reply, by: 'shop' });
        return res.json({ success: true, message: "Refund agreed", complaint });
    }
    if (!reply) throw new HttpError(400, "Write a reply for the customer");
    const complaint = await complaintModel.findOneAndUpdate(
        { _id: complaintId, store: store._id, status: 'Open' },
        { $set: { status: 'Shop replied', shopReply: reply, shopRespondedAt: new Date() } },
        { returnDocument: 'after' },
    );
    if (!complaint) throw new HttpError(409, "This complaint was already answered");
    const order = await orderModel.findById(complaint.order).select('_id');
    await notify(req, complaint.user, `${store.storeName} replied to your complaint about order ${orderRef(order)}: ${reply}`, 'order');
    res.json({ success: true, message: "Reply sent", complaint });
});

// Admin: every complaint, oldest unsettled first by default
const adminComplaints = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const status = COMPLAINT_STATUSES.includes(req.query.status) ? req.query.status : undefined;
    const filter = status ? { status } : { status: { $in: UNSETTLED } };
    const [complaints, total] = await Promise.all([
        complaintModel.find(filter)
            .populate('order', 'items totalAmount paymentMethod paymentStatus deliveredAt')
            .populate('store', 'storeName phone').populate('user', 'name email phone')
            .sort({ createdAt: status ? -1 : 1 }).skip(pagination.skip).limit(pagination.limit).lean(),
        complaintModel.countDocuments(filter),
    ]);
    res.json({ success: true, complaints, pagination: paginationMeta(total, pagination) });
});

// Admin: how each shop handles complaints over the last 90 days, slowest first.
// "Late" means not answered within an hour (counting ones still unanswered after an hour).
const REPLY_DUE_MS = 60 * 60 * 1000;
const complaintStatsByShop = asyncHandler(async (req, res) => {
    const since = new Date(Date.now() - 90 * 24 * 3600 * 1000);
    const late = { $cond: [{ $gt: [{ $subtract: [{ $ifNull: ['$shopRespondedAt', '$$NOW'] }, '$createdAt'] }, REPLY_DUE_MS] }, 1, 0] };
    const stats = await complaintModel.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: {
            _id: '$store',
            complaints: { $sum: 1 },
            answered: { $sum: { $cond: [{ $ifNull: ['$shopRespondedAt', false] }, 1, 0] } },
            late: { $sum: late },
            replyMinutes: { $avg: { $cond: [{ $ifNull: ['$shopRespondedAt', false] }, { $divide: [{ $subtract: ['$shopRespondedAt', '$createdAt'] }, 60000] }, null] } },
            refunded: { $sum: '$refundAmount' },
        } },
        { $sort: { late: -1, replyMinutes: -1 } },
        { $limit: 50 },
        { $lookup: { from: 'stores', localField: '_id', foreignField: '_id', as: 'store', pipeline: [{ $project: { storeName: 1, phone: 1 } }] } },
    ]);
    res.json({ success: true, shops: stats.map(s => ({ ...s, store: s.store[0] || null, replyMinutes: s.replyMinutes === null ? null : Math.round(s.replyMinutes) })) });
});

// Admin: final decision
const adminDecide = asyncHandler(async (req, res) => {
    const { complaintId, reply, refundAmount } = req.body;
    const complaint = await settle(req, complaintId, {}, { amount: refundAmount, reply, by: 'admin' });
    res.json({ success: true, message: refundAmount > 0 ? "Refund agreed" : "Complaint closed", complaint });
});

export { createComplaint, shopComplaints, shopReply, adminComplaints, adminDecide, complaintStatsByShop };
