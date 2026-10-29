import storeModel from "../models/storeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { findDeliveringStores, publicStore, deliversTo, distanceKm, storePoint } from "../utils/shops.js";
import { parseLocation } from "./productController.js";
import reviewModel from "../models/reviewModel.js";

// Shops that deliver to ?lat&lng, nearest first
const nearbyStores = asyncHandler(async (req, res) => {
    const location = parseLocation(req.query);
    if (!location) throw new HttpError(400, "Set your delivery location to find shops near you");

    const nearby = await findDeliveringStores(location, {
        productCount: { $size: { $filter: { input: { $ifNull: ['$inventory', []] }, cond: '$$this.inStock' } } },
    });
    res.json({
        success: true,
        stores: nearby.map(({ store, distanceKm }) => publicStore(store, { distanceKm, productCount: store.productCount })),
    });
});

// A shop's public profile; ?lat&lng adds distance and whether it delivers there
const getStore = asyncHandler(async (req, res) => {
    const store = await storeModel.findOne({ _id: req.params.id, status: 'Active' });
    if (!store) throw new HttpError(404, "Shop not found");

    const location = parseLocation(req.query);
    res.json({
        success: true,
        store: publicStore(store, {
            productCount: store.inventory.filter(i => i.inStock).length,
            ...(location ? {
                distanceKm: Math.round(distanceKm(storePoint(store), location) * 10) / 10,
                deliversHere: deliversTo(store, location),
            } : {}),
            reviews: (await reviewModel.find({ store: store._id }).sort({ createdAt: -1 }).limit(10).populate('user', 'name').lean())
                .map(r => ({ name: r.user?.name || 'Customer', rating: r.rating, comment: r.comment, createdAt: r.createdAt })),
        }),
    });
});

export { nearbyStores, getStore };
