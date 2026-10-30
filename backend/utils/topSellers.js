import orderModel from '../models/orderModel.js';
import productModel from '../models/productModel.js';
import summaryModel from '../models/summaryModel.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const KEY = 'topSellers';

// The 10 products in the most delivered orders over the last 30 days
export const computeTopSellers = () => orderModel.aggregate([
    { $match: { status: 'Delivered', deliveredAt: { $gte: new Date(Date.now() - 30 * DAY_MS) } } },
    { $unwind: '$items' },
    { $match: { 'items.unavailable': { $ne: true } } },
    { $group: { _id: '$items.product', name: { $first: '$items.name' }, nameBn: { $first: '$items.nameBn' }, unit: { $first: '$items.unit' }, orders: { $sum: 1 }, quantity: { $sum: '$items.quantity' } } },
    { $sort: { orders: -1, quantity: -1 } },
    { $limit: 10 },
]);

// Scanning a month of orders is too heavy for every dashboard load, so the list is saved and
// worked out again once it is a day old. The Popular flag is read fresh, so a change shows at once.
export const getTopSellers = async () => {
    let summary = await summaryModel.findById(KEY).lean();
    if (!summary || Date.now() - summary.computedAt.getTime() > DAY_MS) {
        const data = await computeTopSellers();
        summary = { data, computedAt: new Date() };
        await summaryModel.updateOne({ _id: KEY }, { $set: summary }, { upsert: true });
    }
    const popular = new Set((await productModel.find({ _id: { $in: summary.data.map(p => p._id) }, bestseller: true }).select('_id').lean())
        .map(p => String(p._id)));
    return { items: summary.data.map(p => ({ ...p, bestseller: popular.has(String(p._id)) })), computedAt: summary.computedAt };
};
