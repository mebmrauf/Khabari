import mongoose from 'mongoose';

// One-time codes sent by email. Only a hash of the code is stored.
const verificationCodeSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    purpose: { type: String, enum: ['verify-email', 'reset-password'], required: true },
    codeHash: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
}, { timestamps: true });

verificationCodeSchema.index({ user: 1, purpose: 1 });
// MongoDB removes expired codes automatically
verificationCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const verificationCodeModel = mongoose.models.verificationCode || mongoose.model('verificationCode', verificationCodeSchema);
export default verificationCodeModel;
