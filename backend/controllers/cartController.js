import cartModel from "../models/cartModel.js";
import mealPlanModel from "../models/mealPlanModel.js";
import productModel from "../models/productModel.js";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { convertQuantity, nameVariants, normalizeName } from "../utils/units.js";
import { findDeliveringStores, publicStore } from "../utils/shops.js";
import { parseLocation } from "./productController.js";
import { round2 } from "../utils/orders.js";
import { WHOLE_NUMBER_UNITS } from "../config/constants.js";

// Index of catalogue products by every name they can be referred to by
const buildProductIndex = (products) => {
    const index = new Map();
    for (const product of products) {
        for (const name of [product.name, product.nameBn, ...(product.aliases || [])].filter(Boolean)) {
            const key = normalizeName(name);
            if (!index.has(key)) index.set(key, product);
        }
    }
    return index;
};

const findProduct = (ingredient, productsById, index) => {
    if (ingredient.product) return productsById.get(ingredient.product.toString());
    for (const variant of nameVariants(ingredient.name)) {
        if (index.has(variant)) return index.get(variant);
    }
    return null;
};

// Builds the grocery list for the user's own meal plan, matching ingredients to catalogue products
const generateCart = asyncHandler(async (req, res) => {
    const plan = await mealPlanModel.findOne({ _id: req.body.mealPlanId, user: req.user._id }).populate({
        path: 'schedule.recipe',
        select: 'ingredients',
    });
    if (!plan) throw new HttpError(404, "Meal plan not found");

    const products = await productModel.find({}).select('name nameBn aliases unit');
    const productsById = new Map(products.map(p => [p._id.toString(), p]));
    const index = buildProductIndex(products);

    const items = new Map();
    const unmatched = new Map();
    for (const slot of plan.schedule) {
        for (const ing of slot.recipe?.ingredients || []) {
            if (ing.optional) continue;
            const product = findProduct(ing, productsById, index);
            if (!product) {
                const key = `${normalizeName(ing.name)}_${ing.unit}`;
                const entry = unmatched.get(key) || { name: ing.name, quantity: 0, unit: ing.unit };
                entry.quantity += ing.quantity;
                unmatched.set(key, entry);
                continue;
            }
            // Amounts in units that can't be converted (e.g. "2 tbsp" of oil sold per litre) count as one unit
            const quantity = convertQuantity(ing.quantity, ing.unit, product.unit) ?? 1;
            const entry = items.get(product._id.toString()) || { product: product._id, name: product.name, nameBn: product.nameBn, unit: product.unit, quantity: 0 };
            entry.quantity += quantity;
            items.set(product._id.toString(), entry);
        }
    }

    const groceryItems = [...items.values()].map(item => ({
        ...item,
        quantity: WHOLE_NUMBER_UNITS.includes(item.unit) ? Math.ceil(item.quantity) : Math.max(round2(item.quantity), 0.01),
    }));

    const cart = await cartModel.findOneAndUpdate(
        { user: req.user._id },
        { user: req.user._id, mealPlan: plan._id, items: groceryItems, unmatched: [...unmatched.values()] },
        { returnDocument: 'after', upsert: true, sort: { createdAt: -1 } }
    );
    await cartModel.deleteMany({ user: req.user._id, _id: { $ne: cart._id } });

    res.json({ success: true, message: "Grocery list ready", cart });
});

// Prices the unchecked items at every shop that delivers to the user, best coverage first
const quoteShops = async (cart, location) => {
    const wanted = cart.items.filter(i => !i.checked);
    const wantedIds = wanted.map(i => i.product);
    const nearby = await findDeliveringStores(location, {
        inventory: { $filter: { input: { $ifNull: ['$inventory', []] }, cond: { $and: ['$$this.inStock', { $in: ['$$this.product', wantedIds] }] } } },
    });

    return nearby.map(({ store, distanceKm }) => {
        const inventory = new Map(store.inventory.filter(i => i.inStock).map(i => [i.product.toString(), i.price]));
        let total = 0;
        const available = [];
        const missing = [];
        const missingItems = [];
        for (const item of wanted) {
            const price = inventory.get(item.product.toString());
            if (price === undefined) {
                missing.push(item.name);
                missingItems.push({ name: item.name, nameBn: item.nameBn, product: item.product });
            } else {
                total += price * item.quantity;
                available.push(item.product);
            }
        }
        return publicStore(store, { distanceKm, total: round2(total), available, missing, missingItems, coverage: wanted.length ? available.length / wanted.length : 0 });
    }).sort((a, b) => b.coverage - a.coverage || a.total - b.total);
};

// The grocery list plus shop quotes for ?lat&lng (or the address saved on the profile)
const getCart = asyncHandler(async (req, res) => {
    const cart = await cartModel.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (!cart) return res.json({ success: true, cart: null, quotes: [] });

    const names = new Map((await productModel.find({ _id: { $in: cart.items.map(i => i.product) } }).select('nameBn')).map(p => [String(p._id), p.nameBn]));
    cart.items.forEach(item => { item.nameBn = names.get(String(item.product)) || item.nameBn; });

    let location = parseLocation(req.query);
    if (!location) {
        const user = await userModel.findById(req.user._id).select('address.location');
        const saved = user.address?.location;
        if (saved?.lat !== undefined && saved?.lng !== undefined) location = { lat: saved.lat, lng: saved.lng };
    }

    const quotes = location ? await quoteShops(cart, location) : [];
    res.json({ success: true, cart, quotes, hasLocation: Boolean(location) });
});

// The client can tick "already have it" or remove an item; quantities come from the meal plan
const updateCart = asyncHandler(async (req, res) => {
    const cart = await cartModel.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (!cart) throw new HttpError(404, "Grocery list not found");

    const changes = new Map(req.body.items.map(i => [i._id, i]));
    cart.items = cart.items.filter(item => !changes.get(item._id.toString())?.remove);
    cart.items.forEach(item => {
        const checked = changes.get(item._id.toString())?.checked;
        if (checked !== undefined) item.checked = checked;
    });
    await cart.save();

    res.json({ success: true, cart });
});

export { generateCart, updateCart, getCart };
