import mongoose from 'mongoose';

// Grocery list generated from a meal plan; one per user. Prices come from the shop the user picks.
const groceryItemSchema = new mongoose.Schema({
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    name: { type: String, required: true },
    nameBn: { type: String, default: '' },
    quantity: { type: Number, required: true }, // in the product's unit
    unit: { type: String, required: true },
    checked: { type: Boolean, default: false }, // true = user already has it at home
});

const cartSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    mealPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'mealPlan' },
    items: [groceryItemSchema],
    // Recipe ingredients that don't match anything in the catalogue
    unmatched: [{ name: String, quantity: Number, unit: String }],
}, { timestamps: true });

cartSchema.index({ user: 1, createdAt: -1 });

const cartModel = mongoose.models.cart || mongoose.model('cart', cartSchema);
export default cartModel;
