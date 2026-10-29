import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';

const addressSchema = new mongoose.Schema({
    street: { type: String, default: '' },
    area: { type: String, default: '' },
    city: { type: String, default: '' },
    postcode: { type: String, default: '' },
    notes: { type: String, default: '' },
    // Pinned on the map; needed to find shops that deliver to the user
    location: {
        lat: { type: Number },
        lng: { type: Number },
    },
}, { _id: false });

const userSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    emailVerified: { type: Boolean, default: false },
    preferredLanguage: { type: String, enum: ['en', 'bn'], default: 'en' },
    password: { type: String, required: true },
    // Part of every login token; raising it (password change or reset) ends all other sessions
    tokenVersion: { type: Number, default: 0 },
    // Set by the admin; a suspended account can't log in or use the API
    suspended: { type: Boolean, default: false },
    // Optional and not verified; unique when present
    phone: { type: String, unique: true, sparse: true },
    role: { type: String, enum: ROLES, default: 'user' },
    address: { type: addressSchema, default: () => ({}) },
    // Other places the user orders to, e.g. "Ammu's house" (name and phone of whoever receives it)
    savedAddresses: {
        type: [new mongoose.Schema({
            label: { type: String, required: true },
            // Filled in at the first checkout to this place; a new place starts with just its pin
            fullName: { type: String, default: '' },
            phone: { type: String, default: '' },
            street: { type: String, default: '' },
            area: { type: String, default: '' },
            city: { type: String, default: '' },
            notes: { type: String, default: '' },
            location: { lat: { type: Number }, lng: { type: Number } },
        }, { _id: false })],
        default: [],
    },
    preferences: {
        dietaryRestrictions: [{ type: String }],
        budget: { type: Number, default: 0 },
        householdSize: { type: Number, default: 1 },
    },
    points: { type: Number, default: 0, min: 0 },
    // For delivery riders: the shop they deliver for
    riderOf: { type: mongoose.Schema.Types.ObjectId, ref: 'store', default: null },
}, { timestamps: true });

const userModel = mongoose.models.user || mongoose.model('user', userSchema);
export default userModel;
