import mongoose from "mongoose";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, IF_MISSING } from "../config/constants.js";

const orderItemSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    name: { type: String, required: true },
    nameBn: { type: String, default: '' },
    image: { type: String, default: '' },
    unit: { type: String, required: true },
    quantity: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true }, // shop's price per unit when ordered
    lineTotal: { type: Number, required: true },
    // Set by the shop when accepting an order it can only partly fill
    unavailable: { type: Boolean, default: false },
    // Set when the shop first changes the item: what the customer ordered, to cap and explain the change
    orderedQuantity: { type: Number },
    orderedLineTotal: { type: Number },
    // Name of the product this one replaced (out of stock)
    replacedFrom: { type: String, default: '' },
    // This item's own out-of-stock choice; the order's ifMissing applies when not set
    ifMissing: { type: String, enum: IF_MISSING },
}, { _id: false });

const addressSchema = new mongoose.Schema({
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    street: { type: String, required: true },
    area: { type: String, default: '' },
    city: { type: String, required: true },
    notes: { type: String, default: '' },
    location: {
        lat: { type: Number },
        lng: { type: Number },
    },
}, { _id: false });

// Every order is fulfilled by exactly one shop
const orderSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    source: { type: String, enum: ['shop', 'grocery-list'], default: 'shop' },
    // Sent by the app with each checkout; a resend after a timeout returns this order instead of a second one
    requestId: { type: String },
    items: { type: [orderItemSchema], required: true },
    itemsTotal: { type: Number, required: true },
    deliveryFee: { type: Number, required: true },
    serviceFee: { type: Number, required: true },
    pointsUsed: { type: Number, default: 0 },
    pointsDiscount: { type: Number, default: 0 },
    // Set once the points were given back, so a second cancel/reject can't return them again
    pointsReturned: { type: Boolean, default: false },
    totalAmount: { type: Number, required: true },
    address: { type: addressSchema, required: true },

    status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },
    statusHistory: [{
        status: { type: String, enum: ORDER_STATUSES },
        at: { type: Date, default: Date.now },
        note: { type: String, default: '' },
    }],
    shopNote: { type: String, default: '' },
    ifMissing: { type: String, enum: IF_MISSING, default: 'call' },
    // The customer asked to see the items before they're packed; the shop's photos
    wantsPhoto: { type: Boolean, default: false },
    packingPhotos: { type: [String], default: [] },

    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Unpaid' },
    transactionId: { type: String },
    // Other checkout sessions for this order that were also paid; their money is added to refundDue once
    duplicateTranIds: { type: [String], default: [] },
    paidAt: { type: Date },
    // When it was delivered (updatedAt changes later, e.g. when a rider's cash is settled)
    deliveredAt: { type: Date },
    // Amount to send back to an online payer (rejection, cancellation, unavailable items)
    refundDue: { type: Number, default: 0 },
    bankTranId: { type: String, default: '' },
    valId: { type: String, default: '' },
    refundRef: { type: String, default: '' },
    refundRemarks: { type: String, default: '' },
    // Kept when the gateway didn't answer, so the retry reuses it and can't refund twice
    refundTransId: { type: String, default: '' },
    // Refunds SSLCommerz accepted but the bank hasn't completed; checked by utils/refundCheck.js
    refundChecks: [{ ref: { type: String, required: true }, amount: { type: Number, required: true }, _id: false }],

    // 4 digits the customer tells whoever delivers; never sent to the shop or rider (select: false)
    deliveryCode: { type: String, select: false },
    codeAttempts: { type: Number, default: 0 },

    rider: { type: mongoose.Schema.Types.ObjectId, ref: 'user', default: null },
    // Who takes it when that person has no Khabari account: shown to the customer; the shop still enters the code
    deliveryName: { type: String, trim: true, maxlength: 60, default: '' },
    // Cash collected by a rider and handed over to the shopkeeper
    cashSettled: { type: Boolean, default: false },
// optimisticConcurrency: a save fails with VersionError if someone else saved the order since it was
// loaded, so a customer cancel and a shop accept (or two taps) can't both win
}, { timestamps: true, optimisticConcurrency: true });

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ user: 1, requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });
orderSchema.index({ store: 1, status: 1, createdAt: -1 });
orderSchema.index({ store: 1, status: 1, deliveredAt: -1 });
orderSchema.index({ rider: 1, status: 1 });
orderSchema.index({ refundDue: 1 }, { partialFilterExpression: { refundDue: { $gt: 0 } } }); // admin menu counter
orderSchema.index({ status: 1, deliveredAt: -1 }); // admin dashboard: best sellers of the last 30 days
orderSchema.index({ transactionId: 1 });
orderSchema.index({ 'refundChecks.ref': 1 }, { sparse: true });
// Finds unpaid online orders to expire without scanning all orders
orderSchema.index({ createdAt: 1 }, { partialFilterExpression: { paymentMethod: 'Online', status: 'Pending' } });

const orderModel = mongoose.models.order || mongoose.model('order', orderSchema);
export default orderModel;
