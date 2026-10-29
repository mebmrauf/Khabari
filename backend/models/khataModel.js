import mongoose from 'mongoose';

// Baki khata: a shop's credit ledger for regular customers.
// balance > 0 means the customer owes the shop.
const khataCustomerSchema = new mongoose.Schema({
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    name: { type: String, required: true },
    phone: { type: String, default: '' },
    // Linked when the customer has a Khabari account, so they can see their balance
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', default: null },
    balance: { type: Number, default: 0 },
}, { timestamps: true });

khataCustomerSchema.index({ store: 1, name: 1 });
khataCustomerSchema.index({ user: 1 });

const khataEntrySchema = new mongoose.Schema({
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'khataCustomer', required: true },
    // credit: goods given on credit (balance goes up); payment: money received (balance goes down)
    type: { type: String, enum: ['credit', 'payment'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '' },
    // Sent by the app with each new entry; a retried request with the same id is not recorded twice
    requestId: { type: String },
}, { timestamps: true });

khataEntrySchema.index({ customer: 1, createdAt: -1 });
khataEntrySchema.index({ store: 1, requestId: 1 }, { unique: true, partialFilterExpression: { requestId: { $type: 'string' } } });

export const khataCustomerModel = mongoose.models.khataCustomer || mongoose.model('khataCustomer', khataCustomerSchema);
export const khataEntryModel = mongoose.models.khataEntry || mongoose.model('khataEntry', khataEntrySchema);
