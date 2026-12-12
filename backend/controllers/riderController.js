import storeModel from "../models/storeModel.js";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { notify } from "../utils/notify.js";
import { orderRef } from "../utils/mailer.js";
import { pushStatus, markDelivered, checkDeliveryCode, notifyOnTheWay } from "../utils/orders.js";
import { CLOSED_ORDER_STATUSES } from "../config/constants.js";

const becomeRider = async (req, store) => {
    // A rider delivers for one shop, so other invitations are dropped
    await storeModel.updateMany({ _id: { $ne: store._id } }, { $pull: { riderInvites: { user: req.user._id } } });
    await userModel.updateOne({ _id: req.user._id }, { role: 'delivery', riderOf: store._id });
    await notify(req, store.shopkeeper, `${req.user.name} is now a rider for ${store.storeName}.`, 'rider');
};

const LINK_GONE = "This invite link has expired or was already used";

// Public: the page behind the link names the shop before anyone signs in
const riderLinkInfo = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ 'riderLink.code': req.params.code, 'riderLink.expiresAt': { $gt: new Date() }, status: 'Active' }).select('storeName address.area address.city');
    if (!store) throw new HttpError(404, LINK_GONE);
    res.json({ success: true, store: { storeName: store.storeName, area: store.address?.area || store.address?.city || '' } });
});

const acceptRiderLink = asyncHandler(async (req, res) => {
    if (req.user.role !== 'user') throw new HttpError(400, "You are already a shopkeeper or a rider");
    if (!req.user.emailVerified) throw new HttpError(403, "Please verify your email address first");

    // One conditional update, so two people opening the same link can't both join
    const store = await storeModel.findOneAndUpdate(
        { 'riderLink.code': req.body.code, 'riderLink.expiresAt': { $gt: new Date() }, status: 'Active' },
        { $unset: { riderLink: '' }, $pull: { riderInvites: { user: req.user._id } }, $addToSet: { riders: req.user._id } },
        { returnDocument: 'after' }
    );
    if (!store) throw new HttpError(404, LINK_GONE);

    await becomeRider(req, store);
    res.json({ success: true, message: `You now deliver for ${store.storeName}` });
});

const acceptInvite = asyncHandler(async (req, res) => {
    if (req.user.role !== 'user') throw new HttpError(400, "You are already a shopkeeper or a rider");

    const store = await storeModel.findOneAndUpdate(
        { _id: req.body.storeId, status: 'Active', 'riderInvites.user': req.user._id },
        { $pull: { riderInvites: { user: req.user._id } }, $addToSet: { riders: req.user._id } },
        { returnDocument: 'after' }
    );
    if (!store) throw new HttpError(404, "Invitation not found");

    await becomeRider(req, store);
    res.json({ success: true, message: `You now deliver for ${store.storeName}` });
});

const declineInvite = asyncHandler(async (req, res) => {
    await storeModel.updateOne({ _id: req.body.storeId }, { $pull: { riderInvites: { user: req.user._id } } });
    res.json({ success: true, message: "Invitation declined" });
});

// Orders assigned to this rider: active ones plus the last few delivered
const myDeliveries = asyncHandler(async (req, res) => {
    const populate = [{ path: 'store', select: 'storeName phone address location' }, { path: 'user', select: 'name' }];
    const [active, recent, store] = await Promise.all([
        orderModel.find({ rider: req.user._id, status: { $nin: CLOSED_ORDER_STATUSES } }).populate(populate).sort({ createdAt: 1 }),
        orderModel.find({ rider: req.user._id, status: 'Delivered' }).populate(populate).sort({ updatedAt: -1 }).limit(20),
        storeModel.findById(req.user.riderOf).select('storeName'),
    ]);
    const unsettled = await orderModel.aggregate([
        { $match: { rider: req.user._id, paymentMethod: 'COD', status: 'Delivered', cashSettled: false } },
        { $group: { _id: null, amount: { $sum: '$totalAmount' } } },
    ]);
    res.json({ success: true, store, active, recent, cashToHandOver: unsettled[0]?.amount || 0 });
});

const updateDeliveryStatus = asyncHandler(async (req, res) => {
    const { orderId, status } = req.body;
    const order = await orderModel.findOne({ _id: orderId, rider: req.user._id });
    if (!order) throw new HttpError(404, "Order not found among your deliveries");

    const allowed = status === 'Out for Delivery' ? ['Accepted', 'Preparing'] : ['Out for Delivery'];
    if (!allowed.includes(order.status)) throw new HttpError(400, `Can't move an order from ${order.status} to ${status}`);

    if (status === 'Delivered') {
        await checkDeliveryCode(order, req.body.code);
        await markDelivered(req, order);
    } else {
        pushStatus(order, status);
        await order.save();
        await notifyOnTheWay(req, order, req.user.name);
    }
    res.json({ success: true, message: `Order marked as ${status}`, order });
});

export { riderLinkInfo, acceptRiderLink, acceptInvite, declineInvite, myDeliveries, updateDeliveryStatus };
