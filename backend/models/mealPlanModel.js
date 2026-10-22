import mongoose from 'mongoose';
import { MEAL_TYPES } from '../config/constants.js';

const mealSlotSchema = new mongoose.Schema({
    date: { type: Date, required: true },
    mealType: { type: String, enum: MEAL_TYPES, required: true },
    recipe: { type: mongoose.Schema.Types.ObjectId, ref: 'recipe', required: true }
});

// One plan per user: saving a new plan replaces the old one
const mealPlanSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    schedule: [mealSlotSchema]
}, { timestamps: true });

mealPlanSchema.index({ user: 1, createdAt: -1 });

const mealPlanModel = mongoose.models.mealPlan || mongoose.model('mealPlan', mealPlanSchema);
export default mealPlanModel;
