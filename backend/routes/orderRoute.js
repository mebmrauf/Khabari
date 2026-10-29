import express from 'express';
import { getFees, placeOrder, userOrders, cancelOrder } from '../controllers/orderController.js';
import authUser, { requireVerified } from '../middleware/auth.js';
import { validateRequest, placeOrderSchema, orderIdSchema, complaintSchema } from '../middleware/validator.js';
import { createComplaint } from '../controllers/complaintController.js';
import upload from '../middleware/multer.js';

const orderRouter = express.Router();

orderRouter.get('/fees', getFees);
orderRouter.post('/place', authUser, requireVerified, validateRequest(placeOrderSchema), placeOrder);
orderRouter.get('/my', authUser, userOrders);
orderRouter.post('/cancel', authUser, validateRequest(orderIdSchema), cancelOrder);
orderRouter.post('/complaint', authUser, upload.single('photo'), validateRequest(complaintSchema), createComplaint);

export default orderRouter;
