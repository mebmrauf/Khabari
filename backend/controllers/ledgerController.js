import mongoose from "mongoose";
import ledgerModel from "../models/ledgerModel.js";
import storeModel from "../models/storeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { ledgerWrite } from "../utils/orders.js";
import { notify } from "../utils/notify.js";

const entriesPage = async (storeId, query) => {
    const pagination = getPagination(query, { defaultLimit: 30, maxLimit: 100 });
    const [entries, total] = await Promise.all([
        ledgerModel.find({ store: storeId }).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
        ledgerModel.countDocuments({ store: storeId }),
    ]);
    return { entries, pagination: paginationMeta(total, pagination) };
};

// Shop: its balance with Khabari and the latest entries
const myLedger = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ shopkeeper: req.user._id }).select('balance');
    if (!store) throw new HttpError(404, "Store not found");
    res.json({ success: true, balance: store.balance || 0, ...await entriesPage(store._id, req.query) });
});

// Admin: shops with money to settle, the largest amounts first
const listBalances = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    // $nin null also skips shops created before balances existed (no field)
    const filter = { balance: { $nin: [0, null] } };
    const [stores, total] = await Promise.all([
        storeModel.find(filter).select('storeName phone balance status').sort({ balance: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
        storeModel.countDocuments(filter),
    ]);
    res.json({ success: true, stores, pagination: paginationMeta(total, pagination) });
});

const storeEntries = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.storeId)) throw new HttpError(400, "Invalid value for storeId");
    const store = await storeModel.findById(req.params.storeId).select('storeName balance').lean();
    if (!store) throw new HttpError(404, "Store not found");
    res.json({ success: true, store, ...await entriesPage(store._id, req.query) });
});

// Admin: money sent to a shop ("paid") or received from it ("received"), with the bKash/bank reference
const recordPayment = asyncHandler(async (req, res) => {
    const { storeId, direction, amount, note } = req.body;
    const store = await storeModel.findById(storeId).select('shopkeeper');
    if (!store) throw new HttpError(404, "Store not found");
    await mongoose.connection.transaction(ledgerWrite({ store: store._id, kind: 'payout', amount: direction === 'paid' ? -amount : amount, note }));
    await notify(req, store.shopkeeper, direction === 'paid'
        ? `Khabari sent you ৳${amount}. ${note}`
        : `Khabari received ৳${amount} from your shop. ${note}`, 'store');
    const updated = await storeModel.findById(store._id).select('balance').lean();
    res.json({ success: true, message: "Payment recorded", balance: updated.balance });
});

export { myLedger, listBalances, storeEntries, recordPayment };
