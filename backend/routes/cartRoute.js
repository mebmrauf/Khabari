import express from 'express';
import { generateCart, updateCart, getCart } from '../controllers/cartController.js';
import authUser from '../middleware/auth.js';
import { validateRequest, generateCartSchema, updateCartSchema } from '../middleware/validator.js';

const cartRouter = express.Router();

cartRouter.post('/generate', authUser, validateRequest(generateCartSchema), generateCart);
cartRouter.put('/update', authUser, validateRequest(updateCartSchema), updateCart);
cartRouter.get('/my-cart', authUser, getCart);

export default cartRouter;
