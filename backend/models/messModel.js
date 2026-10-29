import mongoose from 'mongoose';

// Bachelor mess: people sharing a flat who cook together and split the bazar by meals eaten.
// Members either have a Khabari account (joined with the invite code) or were added by name by a manager.
const memberSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', default: null },
    name: { type: String, required: true, trim: true },
    isManager: { type: Boolean, default: false },
    // Members who leave keep their history; they are only dropped from future splits
    active: { type: Boolean, default: true },
    joinedAt: { type: Date, default: Date.now },
    // Each stay in the mess (see setMemberActive); the last one is open while the member is active.
    // No default: Mongoose would fill it in on older documents and date their stay from today.
    periods: [{ from: { type: Date, required: true }, to: { type: Date, default: null }, _id: false }],
});

const messSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    inviteCode: { type: String, required: true, unique: true },
    members: [memberSchema],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
}, { timestamps: true });

messSchema.index({ 'members.user': 1 });

// Meals one member ate on one day (half meals allowed)
const messMealSchema = new mongoose.Schema({
    mess: { type: mongoose.Schema.Types.ObjectId, ref: 'mess', required: true },
    member: { type: mongoose.Schema.Types.ObjectId, required: true },
    day: { type: String, required: true }, // YYYY-MM-DD
    month: { type: String, required: true }, // YYYY-MM
    count: { type: Number, required: true, min: 0 },
}, { timestamps: true });

messMealSchema.index({ mess: 1, member: 1, day: 1 }, { unique: true });
messMealSchema.index({ mess: 1, month: 1 });

// Money in the mess for a month:
// bazar  - food shopping, split by meals
// shared - rent, bills, cook and other fixed costs, split equally
// deposit - money a member handed to the manager for the mess fund
// For bazar and shared, paidBy is the member who paid from their own pocket, or null when paid from the fund.
const messEntrySchema = new mongoose.Schema({
    mess: { type: mongoose.Schema.Types.ObjectId, ref: 'mess', required: true },
    kind: { type: String, enum: ['bazar', 'shared', 'deposit'], required: true },
    day: { type: String, required: true },
    month: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Set when the bazar came from a Khabari order, so it is only added once
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'order', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
}, { timestamps: true });

messEntrySchema.index({ mess: 1, month: 1, day: -1 });
messEntrySchema.index({ mess: 1, order: 1 }, { unique: true, partialFilterExpression: { order: { $type: 'objectId' } } });

export const messModel = mongoose.models.mess || mongoose.model('mess', messSchema);
export const messMealModel = mongoose.models.messMeal || mongoose.model('messMeal', messMealSchema);
export const messEntryModel = mongoose.models.messEntry || mongoose.model('messEntry', messEntrySchema);
