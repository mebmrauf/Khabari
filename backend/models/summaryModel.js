import mongoose from 'mongoose';

// Results of heavy reports, worked out at most once a day instead of on every page load
const summarySchema = new mongoose.Schema({
    _id: { type: String },  // report name, e.g. "topSellers"
    data: { type: mongoose.Schema.Types.Mixed, default: null },
    computedAt: { type: Date, required: true },
});

const summaryModel = mongoose.models.summary || mongoose.model('summary', summarySchema);
export default summaryModel;
