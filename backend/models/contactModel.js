import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    isRead: { type: Boolean, default: false },
    replies: [{ text: { type: String, required: true }, at: { type: Date, default: Date.now }, _id: false }],
}, { timestamps: true });

contactSchema.index({ isRead: 1 });

const contactModel = mongoose.models.contact || mongoose.model('contact', contactSchema);
export default contactModel;
