import mongoose from 'mongoose';
import { RECIPE_STATUSES } from '../config/constants.js';

const ingredientSchema = new mongoose.Schema({
    name: { type: String, required: true },
    nameBn: { type: String, default: '' },
    // Catalogue item this ingredient is bought as (optional; otherwise matched by name)
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'product', default: null },
    quantity: { type: Number, required: true },
    unit: { type: String, required: true },
    optional: { type: Boolean, default: false }
});

const recipeSchema = new mongoose.Schema({
    title: { type: String, required: true },
    titleBn: { type: String, default: '' },
    description: { type: String, required: true },
    descriptionBn: { type: String, default: '' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    ingredients: [ingredientSchema],
    steps: [{ type: String, required: true }],
    stepsBn: [{ type: String }],
    prepTime: { type: Number }, // in minutes
    servingSize: { type: Number },
    images: [{ type: String }],
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'user' }],
    saves: [{ type: mongoose.Schema.Types.ObjectId, ref: 'user' }],
    status: { type: String, enum: RECIPE_STATUSES, default: 'Pending' },
    pointsAwarded: { type: Boolean, default: false }
}, { timestamps: true });

recipeSchema.index({ status: 1, createdAt: -1 });
recipeSchema.index({ author: 1, createdAt: -1 });

const recipeModel = mongoose.models.recipe || mongoose.model('recipe', recipeSchema);
export default recipeModel;
