import express from 'express';
import { uploadRecipe, getFeed, getMyRecipes, getSavedRecipes, getRecipeById, toggleLike, toggleSave } from '../controllers/recipeController.js';
import authUser, { optionalAuth, requireVerified } from '../middleware/auth.js';
import upload from '../middleware/multer.js';
import { validateRequest, recipeSchema } from '../middleware/validator.js';

const recipeRouter = express.Router();

recipeRouter.post('/upload', authUser, requireVerified, upload.array('images', 4), validateRequest(recipeSchema), uploadRecipe);
recipeRouter.get('/feed', optionalAuth, getFeed);
recipeRouter.get('/mine', authUser, getMyRecipes);
recipeRouter.get('/saved', authUser, getSavedRecipes);
recipeRouter.post('/:id/like', authUser, toggleLike);
recipeRouter.post('/:id/save', authUser, toggleSave);
recipeRouter.get('/:id', optionalAuth, getRecipeById);

export default recipeRouter;
