import categoryModel from "../models/categoryModel.js";
import productModel from "../models/productModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";

const listCategories = asyncHandler(async (req, res) => {
    const categories = await categoryModel.find({}).sort({ name: 1 });
    res.json({ success: true, categories });
});

const addCategory = asyncHandler(async (req, res) => {
    const { name, nameBn, value, subCategories } = req.body;

    const exists = await categoryModel.exists({ $or: [{ value }, { name }] });
    if (exists) throw new HttpError(409, "A category with this name or value already exists");

    const category = await categoryModel.create({ name, nameBn, value, subCategories });
    res.status(201).json({ success: true, message: "Category added successfully", category });
});

const updateCategory = asyncHandler(async (req, res) => {
    const { id, name, nameBn, value, subCategories } = req.body;
    if (!id) throw new HttpError(400, "Category id is required");

    const existing = await categoryModel.findById(id);
    if (!existing) throw new HttpError(404, "Category not found");

    const category = await categoryModel.findByIdAndUpdate(id, { name, nameBn, value, subCategories }, { returnDocument: 'after', runValidators: true });

    // Keep products pointing at the category when its value is renamed
    if (existing.value !== value) {
        await productModel.updateMany({ category: existing.value }, { category: value });
    }

    res.json({ success: true, message: "Category updated successfully", category });
});

const removeCategory = asyncHandler(async (req, res) => {
    const category = await categoryModel.findById(req.body.id);
    if (!category) throw new HttpError(404, "Category not found");

    const inUse = await productModel.countDocuments({ category: category.value });
    if (inUse > 0) throw new HttpError(409, `This category is used by ${inUse} product(s). Move or delete them first.`);

    await category.deleteOne();
    res.json({ success: true, message: "Category removed successfully" });
});

export { listCategories, addCategory, updateCategory, removeCategory };
