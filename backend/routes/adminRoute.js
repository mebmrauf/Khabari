import express from 'express';
import {
    dashboardStats, getUsers, getAllRecipes, updateRecipeStatus,
    getStores, decideStore, getMessages, markMessageRead,
} from '../controllers/adminController.js';
import { allOrders, adminUpdateStatus, markRefunded } from '../controllers/orderController.js';
import adminAuth from '../middleware/adminAuth.js';
import {
    validateRequest, recipeStatusSchema, storeDecisionSchema, idSchema, adminOrderStatusSchema, orderIdSchema,
} from '../middleware/validator.js';

const adminRouter = express.Router();

adminRouter.use(adminAuth);

adminRouter.get('/dashboard', dashboardStats);
adminRouter.get('/users', getUsers);
adminRouter.get('/recipes', getAllRecipes);
adminRouter.put('/recipe/status', validateRequest(recipeStatusSchema), updateRecipeStatus);
adminRouter.get('/stores', getStores);
adminRouter.put('/store', validateRequest(storeDecisionSchema), decideStore);
adminRouter.get('/orders', allOrders);
adminRouter.put('/order/status', validateRequest(adminOrderStatusSchema), adminUpdateStatus);
adminRouter.put('/order/refunded', validateRequest(orderIdSchema), markRefunded);
adminRouter.get('/messages', getMessages);
adminRouter.put('/message/read', validateRequest(idSchema), markMessageRead);

export default adminRouter;
