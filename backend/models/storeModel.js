import mongoose from 'mongoose';
import { STORE_STATUSES, DELIVERY_FEE } from '../config/constants.js';

// A catalogue product this shop sells, at the shop's own price per product unit
const inventoryItemSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    price: { type: Number, required: true, min: 0 },
    inStock: { type: Boolean, default: true },
    // The price before the last change, shown to customers for 30 days so a price raised just before a
    // "discount" is visible
    previousPrice: { type: Number },
    priceChangedAt: { type: Date },
}, { timestamps: true });

const storeSchema = new mongoose.Schema({
    shopkeeper: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true, unique: true },
    storeName: { type: String, required: true },
    phone: { type: String, required: true },
    address: {
        street: { type: String, required: true },
        area: { type: String, default: '' },
        city: { type: String, required: true },
    },
    // GeoJSON point: coordinates are [longitude, latitude]
    location: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], required: true },
    },
    deliveryRadiusKm: { type: Number, default: 3, min: 0.5, max: 15 },
    deliveryFee: { type: Number, default: DELIVERY_FEE, min: 0 },
    minOrder: { type: Number, default: 0, min: 0 },
    // "HH:MM" in Bangladesh time; closeTime earlier than openTime means open past midnight
    openTime: { type: String, default: '08:00' },
    closeTime: { type: String, default: '22:00' },
    // Lets the shopkeeper pause orders without changing hours
    acceptingOrders: { type: Boolean, default: true },
    photos: [{ type: String }],

    // Verification details submitted with the application (seen only by the shopkeeper and admin)
    nidNumber: { type: String, required: true },
    tradeLicense: { type: String, default: '' },
    status: { type: String, enum: STORE_STATUSES, default: 'Pending' },
    rejectReason: { type: String, default: '' },
    approvedAt: { type: Date },

    inventory: [inventoryItemSchema],
    riders: [{ type: mongoose.Schema.Types.ObjectId, ref: 'user' }],
    // Shareable rider invitation: works once, then it is removed. Only ever returned to the shop's owner
    riderLink: {
        type: new mongoose.Schema({ code: String, expiresAt: Date }, { _id: false }),
        select: false,
    },
    riderInvites: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
        invitedAt: { type: Date, default: Date.now },
    }],
    // Average of the reviews (see reviewModel), kept with its sum and count so one atomic update
    // changes all three when a review is added or edited
    rating: { type: Number, default: 0 },
    ratingSum: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    // Minutes from order to door for the last 30 deliveries; their median is shown as "usually ~35 min"
    deliveryMinutes: { type: [Number], default: [] },
    usualDeliveryMinutes: { type: Number, default: null },
    // What Khabari owes the shop (negative: the shop owes Khabari); see ledgerModel
    balance: { type: Number, default: 0 },
    // Set by the admin after visiting the shop in person
    verified: { type: Boolean, default: false },
    verifiedAt: { type: Date },
}, { timestamps: true });

storeSchema.index({ location: '2dsphere' });
storeSchema.index({ status: 1 });
storeSchema.index({ 'riderLink.code': 1 }, { sparse: true });

// Admin payouts list: shops with the most money to settle first
storeSchema.index({ balance: -1 });

const storeModel = mongoose.models.store || mongoose.model('store', storeSchema);
export default storeModel;
