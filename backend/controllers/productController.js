import mongoose from "mongoose";
import productModel from "../models/productModel.js";
import storeModel from "../models/storeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { uploadImages, collectFiles } from "../utils/uploadImages.js";
import { findDeliveringStores, publicStore } from "../utils/shops.js";

export const PRODUCT_IMAGE_FIELDS = ['image1', 'image2', 'image3', 'image4'];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseLocation = (query) => {
    const lat = Number(query.lat);
    const lng = Number(query.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

// add product
const addProduct = asyncHandler(async (req, res) => {
    const files = collectFiles(req.files, PRODUCT_IMAGE_FIELDS);
    if (files.length === 0) throw new HttpError(400, "Add at least one product image");

    const image = await uploadImages(files, 'khabari/products');
    const product = await productModel.create({ ...req.body, image, date: Date.now() });

    res.status(201).json({ success: true, message: 'Product successfully created!', product });
});

// update product details (images are kept unless new ones are uploaded)
const updateProduct = asyncHandler(async (req, res) => {
    const { id, ...fields } = req.body;
    const files = collectFiles(req.files, PRODUCT_IMAGE_FIELDS);
    if (files.length > 0) fields.image = await uploadImages(files, 'khabari/products');

    const product = await productModel.findByIdAndUpdate(id, fields, { returnDocument: 'after', runValidators: true });
    if (!product) throw new HttpError(404, "Product not found");

    res.json({ success: true, message: 'Product updated', product });
});

// A shop's price change is shown to customers for 30 days
const PRICE_CHANGE_SHOWN_MS = 30 * 24 * 3600 * 1000;

// Catalogue listing with optional search and filters.
// With ?storeId=, only products that shop sells are returned, with the shop's price and stock.
const listProducts = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 500 });

    const filter = {};
    if (req.query.category) filter.category = String(req.query.category);
    if (req.query.subCategory) filter.subCategory = String(req.query.subCategory);
    if (req.query.bestseller === 'true') filter.bestseller = true;
    if (req.query.q) {
        const q = new RegExp(escapeRegex(String(req.query.q)), 'i');
        filter.$or = [{ name: q }, { nameBn: q }, { aliases: q }];
    }

    let shopPrices = null;
    if (req.query.storeId) {
        const store = await storeModel.findOne({ _id: req.query.storeId, status: 'Active' }).select('inventory');
        if (!store) throw new HttpError(404, "Shop not found");
        shopPrices = new Map(store.inventory.map(i => [i.product.toString(), i]));
        filter._id = { $in: [...shopPrices.keys()] };
    }

    const [products, total] = await Promise.all([
        productModel.find(filter).sort({ date: -1 }).skip(pagination.skip).limit(pagination.limit),
        productModel.countDocuments(filter),
    ]);

    const result = shopPrices
        ? products.map(p => {
            const item = shopPrices.get(p._id.toString());
            const recentChange = item.priceChangedAt && Date.now() - item.priceChangedAt.getTime() < PRICE_CHANGE_SHOWN_MS;
            return {
                ...p.toObject(), shopPrice: item.price, inStock: item.inStock,
                ...(recentChange && { previousPrice: item.previousPrice, priceChangedAt: item.priceChangedAt }),
            };
        })
        : products;

    res.json({ success: true, products: result, pagination: paginationMeta(total, pagination) });
});

// remove product (also removes it from every shop's inventory)
const removeProduct = asyncHandler(async (req, res) => {
    const product = await productModel.findByIdAndDelete(req.body.id);
    if (!product) throw new HttpError(404, "Product not found");
    await storeModel.updateMany({}, { $pull: { inventory: { product: product._id } } });
    res.json({ success: true, message: 'Product deleted successfully' });
});

// single product info (public)
const singleProduct = asyncHandler(async (req, res) => {
    const product = await productModel.findById(req.params.id);
    if (!product) throw new HttpError(404, "Product not found");
    res.json({ success: true, product });
});

// Shops that deliver to ?lat&lng and sell this product, cheapest first
const productOffers = asyncHandler(async (req, res) => {
    const location = parseLocation(req.query);
    if (!location) throw new HttpError(400, "Set your delivery location to see shop prices");

    if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(400, "Invalid value for id");
    const productId = new mongoose.Types.ObjectId(String(req.params.id));
    const nearby = await findDeliveringStores(location, {
        inventory: { $filter: { input: { $ifNull: ['$inventory', []] }, cond: { $eq: ['$$this.product', productId] } } },
    });
    const offers = nearby
        .map(({ store, distanceKm }) => {
            const item = store.inventory.find(i => i.product.toString() === req.params.id);
            return item ? publicStore(store, { distanceKm, price: item.price, inStock: item.inStock }) : null;
        })
        .filter(Boolean)
        .sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.price - b.price);

    res.json({ success: true, offers });
});

export { listProducts, addProduct, updateProduct, removeProduct, singleProduct, productOffers, parseLocation };
