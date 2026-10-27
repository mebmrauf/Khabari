import mongoose from 'mongoose';
import { PRODUCT_UNITS } from '../config/constants.js';

// Master catalogue managed by the admin. Shops set their own price and stock for these items.
const ProductSchema = new mongoose.Schema({
    name: { type: String, required: true },
    nameBn: { type: String, default: '' },
    description: { type: String, required: true },
    descriptionBn: { type: String, default: '' },
    // Typical market price per unit, shown when no shop is chosen
    price: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, required: true, default: 'pcs' },
    image: { type: Array, required: true },
    category: { type: String, required: true },
    subCategory: { type: String, required: true },
    // Other names used in recipes, e.g. "chal" for rice; used to match recipe ingredients
    aliases: [{ type: String }],
    bestseller: { type: Boolean, default: false },
    date: { type: Number, required: true }
})

ProductSchema.index({ category: 1, subCategory: 1, date: -1 });

const productModel = mongoose.models.product || mongoose.model('product', ProductSchema);
export default productModel;
