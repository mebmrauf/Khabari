import mongoose from 'mongoose';

// The money account between Khabari and each shop. `amount` is what Khabari owes the shop:
// positive for an online order Khabari collected, negative for the fee a shop keeps from a cash
// order, a complaint refund the shop bears, or a payout Khabari sent. The shop's running total is
// storeModel.balance, changed in the same transaction as each entry.
const ledgerSchema = new mongoose.Schema({
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    kind: { type: String, enum: ['order', 'complaint', 'payout'], required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'order' },
    complaint: { type: mongoose.Schema.Types.ObjectId, ref: 'complaint' },
    amount: { type: Number, required: true },
    note: { type: String, default: '' },
}, { timestamps: true });

ledgerSchema.index({ store: 1, createdAt: -1 });
// One entry per delivered order and per refunded complaint, whatever retries happen
ledgerSchema.index({ order: 1 }, { unique: true, partialFilterExpression: { kind: 'order' } });
ledgerSchema.index({ complaint: 1 }, { unique: true, partialFilterExpression: { kind: 'complaint' } });

const ledgerModel = mongoose.models.ledger || mongoose.model('ledger', ledgerSchema);
export default ledgerModel;
