import mongoose from 'mongoose';

// One review per customer per shop. Kept out of the shop document so a popular shop's reviews can't
// grow it without limit (MongoDB caps documents at 16 MB) or be loaded with every shop lookup.
const reviewSchema = new mongoose.Schema({
    store: { type: mongoose.Schema.Types.ObjectId, ref: 'store', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '' },
}, { timestamps: true });

reviewSchema.index({ store: 1, user: 1 }, { unique: true });
reviewSchema.index({ store: 1, createdAt: -1 });

const reviewModel = mongoose.models.review || mongoose.model('review', reviewSchema);
export default reviewModel;
