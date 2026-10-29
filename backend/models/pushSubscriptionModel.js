import mongoose from 'mongoose';

// A browser that agreed to show Khabari notifications while the app is closed (one per device)
const pushSubscriptionSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    endpoint: { type: String, required: true },
    keys: {
        p256dh: { type: String, required: true },
        auth: { type: String, required: true },
    },
    // Language the notification text is sent in
    lang: { type: String, enum: ['en', 'bn'], default: 'en' },
}, { timestamps: true });

// A device belongs to whoever subscribed last on it (a shared phone changes hands)
pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });
pushSubscriptionSchema.index({ user: 1, updatedAt: -1 });

const pushSubscriptionModel = mongoose.models.pushSubscription || mongoose.model('pushSubscription', pushSubscriptionSchema);
export default pushSubscriptionModel;
