import express from 'express';
import { listProducts, addProduct, updateProduct, removeProduct, singleProduct, productOffers, PRODUCT_IMAGE_FIELDS } from '../controllers/productController.js';
import upload from "../middleware/multer.js";
import adminAuth from "../middleware/adminAuth.js";
import { validateRequest, productSchema, productUpdateSchema, idSchema } from '../middleware/validator.js';

const productRouter = express.Router();

const productImages = upload.fields(PRODUCT_IMAGE_FIELDS.map(name => ({ name, maxCount: 1 })));

productRouter.get('/list', listProducts);
productRouter.post('/add', adminAuth, productImages, validateRequest(productSchema), addProduct);
productRouter.post('/update', adminAuth, productImages, validateRequest(productUpdateSchema), updateProduct);
productRouter.post('/remove', adminAuth, validateRequest(idSchema), removeProduct);
productRouter.get('/:id/offers', productOffers);
productRouter.get('/:id', singleProduct);

export default productRouter;
