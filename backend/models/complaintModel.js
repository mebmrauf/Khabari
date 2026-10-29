import mongoose from 'mongoose';
import { COMPLAINT_REASONS, COMPLAINT_STATUSES } from '../config/constants.js';

// "Report a problem" on a delivered order. The shop answers first (and can refund at once);
// anything it doesn't settle goes to the admin, who decides.
const complaintSchema = new mongoose.Schema({
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'order', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    reason: { type: String, enum: COMPLAINT_REASONS, required: true },
    note: { type: String, default: '' },
    photo: { type: String, default: '' },
    // bKash/Nagad number for refunding a cash-on-delivery order
    refundTo: { type: String, default: '' },
    status: { type: String, enum: COMPLAINT_STATUSES, default: 'Open' },
    shopReply: { type: String, default: '' },
    // When the shop first answered (reply or refund): its reply time is tracked for the admin
    shopRespondedAt: { type: Date },
    adminNote: { type: String, default: '' },
    refundAmount: { type: Number, default: 0 },
    resolvedBy: { type: String, enum: ['', 'shop', 'admin'], default: '' },
    resolvedAt: { type: Date },
}, { timestamps: true });

// One complaint per order
complaintSchema.index({ order: 1 }, { unique: true });
complaintSchema.index({ store: 1, createdAt: -1 });
complaintSchema.index({ status: 1, createdAt: 1 });

const complaintModel = mongoose.models.complaint || mongoose.model('complaint', complaintSchema);
export default complaintModel;
