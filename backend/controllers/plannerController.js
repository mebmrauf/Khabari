import mealPlanModel from "../models/mealPlanModel.js";
import recipeModel from "../models/recipeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { parseDay, toDayKey, addDays, todayKey } from "../utils/dates.js";

const POPULATE_RECIPE = { path: 'schedule.recipe', select: 'title titleBn prepTime images servingSize' };

const loadPlan = (userId) => mealPlanModel.findOne({ user: userId }).sort({ createdAt: -1 });

// Makes sure every referenced recipe exists and is approved
const assertRecipesApproved = async (recipeIds) => {
    const unique = [...new Set(recipeIds.map(String))];
    const count = await recipeModel.countDocuments({ _id: { $in: unique }, status: 'Approved' });
    if (count !== unique.length) throw new HttpError(400, "One or more recipes are not available");
};

// Keeps one entry per (day, meal type); later entries win
const dedupeSchedule = (schedule) => {
    const byKey = new Map();
    for (const slot of schedule) byKey.set(`${toDayKey(slot.date)}_${slot.mealType}`, slot);
    return [...byKey.values()].sort((a, b) => new Date(a.date) - new Date(b.date));
};

// Saves a whole plan, replacing the user's previous one
const createPlan = asyncHandler(async (req, res) => {
    const { startDate, endDate, schedule } = req.body;
    if (endDate < startDate) throw new HttpError(400, "endDate must be on or after startDate");
    if (schedule.some(s => s.date < startDate || s.date > endDate)) {
        throw new HttpError(400, "Every meal must fall between startDate and endDate");
    }
    await assertRecipesApproved(schedule.map(s => s.recipe));

    const plan = await mealPlanModel.findOneAndUpdate(
        { user: req.user._id },
        {
            user: req.user._id,
            startDate: parseDay(startDate),
            endDate: parseDay(endDate),
            schedule: dedupeSchedule(schedule.map(s => ({ ...s, date: parseDay(s.date) }))),
        },
        { returnDocument: 'after', upsert: true, sort: { createdAt: -1 }, runValidators: true }
    ).populate(POPULATE_RECIPE);

    // Older versions created a new plan per save; drop any leftovers
    await mealPlanModel.deleteMany({ user: req.user._id, _id: { $ne: plan._id } });

    res.status(201).json({ success: true, message: "Meal plan saved successfully", plan });
});

const getPlan = asyncHandler(async (req, res) => {
    const plan = await loadPlan(req.user._id).populate(POPULATE_RECIPE);
    res.json({ success: true, plan });
});

// Adds or replaces one meal; creates a 7-day plan starting today if the user has none
const setSlot = asyncHandler(async (req, res) => {
    const { date, mealType, recipeId } = req.body;
    await assertRecipesApproved([recipeId]);

    let plan = await loadPlan(req.user._id);
    if (!plan) {
        const start = date < todayKey() ? date : todayKey();
        plan = new mealPlanModel({ user: req.user._id, startDate: parseDay(start), endDate: parseDay(addDays(start, 6)), schedule: [] });
    }

    plan.schedule = plan.schedule.filter(s => !(toDayKey(s.date) === date && s.mealType === mealType));
    plan.schedule.push({ date: parseDay(date), mealType, recipe: recipeId });
    plan.schedule.sort((a, b) => a.date - b.date);
    if (parseDay(date) < plan.startDate) plan.startDate = parseDay(date);
    if (parseDay(date) > plan.endDate) plan.endDate = parseDay(date);

    await plan.save();
    await plan.populate(POPULATE_RECIPE);
    res.json({ success: true, message: "Meal added to your plan", plan });
});

const removeSlot = asyncHandler(async (req, res) => {
    const { date, mealType } = req.body;
    const plan = await loadPlan(req.user._id);
    if (!plan) throw new HttpError(404, "You don't have a meal plan yet");

    plan.schedule = plan.schedule.filter(s => !(toDayKey(s.date) === date && s.mealType === mealType));
    await plan.save();
    await plan.populate(POPULATE_RECIPE);
    res.json({ success: true, message: "Meal removed", plan });
});

export { createPlan, getPlan, setSlot, removeSlot };
