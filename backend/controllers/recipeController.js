import recipeModel from "../models/recipeModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { uploadImages } from "../utils/uploadImages.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Replaces the like/save id arrays with counts and flags for the current viewer
const toPublicRecipe = (recipe, userId) => {
    const obj = recipe.toObject ? recipe.toObject() : recipe;
    const id = userId?.toString();
    const { likes = [], saves = [], pointsAwarded, ...rest } = obj;
    return {
        ...rest,
        likesCount: likes.length,
        likedByMe: id ? likes.some(l => l.toString() === id) : false,
        savedByMe: id ? saves.some(s => s.toString() === id) : false,
    };
};

// Upload a new recipe
const uploadRecipe = asyncHandler(async (req, res) => {
    const images = await uploadImages(req.files || [], 'khabari/recipes');

    const recipe = await recipeModel.create({
        ...req.body,
        author: req.user._id,
        images,
    });

    res.status(201).json({ success: true, message: "Recipe uploaded successfully and pending approval.", recipe: toPublicRecipe(recipe, req.user._id) });
});

// Approved recipes, newest first, with optional search
const getFeed = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = { status: 'Approved' };
    if (req.query.q) {
        const q = new RegExp(escapeRegex(String(req.query.q)), 'i');
        filter.$or = [{ title: q }, { titleBn: q }];
    }

    const [recipes, total] = await Promise.all([
        recipeModel.find(filter).populate('author', 'name').sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        recipeModel.countDocuments(filter),
    ]);

    res.json({
        success: true,
        recipes: recipes.map(r => toPublicRecipe(r, req.user?._id)),
        pagination: paginationMeta(total, pagination),
    });
});

// All of the current user's own recipes, any status
const getMyRecipes = asyncHandler(async (req, res) => {
    const filter = { author: req.user._id };
    if (req.query.status) filter.status = String(req.query.status);
    const recipes = await recipeModel.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, recipes: recipes.map(r => toPublicRecipe(r, req.user._id)) });
});

const getSavedRecipes = asyncHandler(async (req, res) => {
    const recipes = await recipeModel.find({ saves: req.user._id, status: 'Approved' }).populate('author', 'name').sort({ createdAt: -1 });
    res.json({ success: true, recipes: recipes.map(r => toPublicRecipe(r, req.user._id)) });
});

// Get recipe details: approved recipes are public, others only for their author
const getRecipeById = asyncHandler(async (req, res) => {
    const recipe = await recipeModel.findById(req.params.id).populate('author', 'name');
    const isAuthor = recipe && req.user && recipe.author?._id.toString() === req.user._id.toString();
    if (!recipe || (recipe.status !== 'Approved' && !isAuthor)) {
        throw new HttpError(404, "Recipe not found");
    }
    res.json({ success: true, recipe: toPublicRecipe(recipe, req.user?._id) });
});

// Toggles the current user in the recipe's `likes` or `saves` array
const toggleMembership = (field) => asyncHandler(async (req, res) => {
    const recipe = await recipeModel.findOne({ _id: req.params.id, status: 'Approved' }).select(field);
    if (!recipe) throw new HttpError(404, "Recipe not found");

    const userId = req.user._id;
    const active = recipe[field].some(id => id.toString() === userId.toString());
    const updated = await recipeModel.findByIdAndUpdate(
        recipe._id,
        active ? { $pull: { [field]: userId } } : { $addToSet: { [field]: userId } },
        { new: true }
    );

    res.json({ success: true, active: !active, recipe: toPublicRecipe(updated, userId) });
});

const toggleLike = toggleMembership('likes');
const toggleSave = toggleMembership('saves');

export { uploadRecipe, getFeed, getMyRecipes, getSavedRecipes, getRecipeById, toggleLike, toggleSave };
