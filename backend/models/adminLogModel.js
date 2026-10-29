import mongoose from 'mongoose';

// Every change made from the admin panel (refunds, order status overrides, shop decisions, catalogue
// edits), so money-moving actions can be traced later. Written by adminAuth.
const adminLogSchema = new mongoose.Schema({
    action: { type: String, required: true }, // e.g. "PUT /api/admin/order/refunded"
    target: { type: String, default: '' },    // id of the order, shop, product... when the request names one
    details: { type: String, default: '' },   // request body, without passwords or files
    ip: { type: String, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false } });

adminLogSchema.index({ createdAt: -1 });

const adminLogModel = mongoose.models.adminLog || mongoose.model('adminLog', adminLogSchema);
export default adminLogModel;
