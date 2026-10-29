import express from 'express';
import { getFees, placeOrder, userOrders, cancelOrder } from '../controllers/orderController.js';
import authUser from '../middleware/auth.js';
import { validateRequest, placeOrderSchema, orderIdSchema } from '../middleware/validator.js';

const orderRouter = express.Router();

orderRouter.get('/fees', getFees);
// Unverified customers may place cash on delivery orders; placeOrder enforces their limits
orderRouter.post('/place', authUser, validateRequest(placeOrderSchema), placeOrder);
orderRouter.get('/my', authUser, userOrders);
orderRouter.post('/cancel', authUser, validateRequest(orderIdSchema), cancelOrder);

export default orderRouter;
