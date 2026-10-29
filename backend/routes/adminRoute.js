import express from 'express';
import {
    dashboardStats, getUsers, getAllRecipes, updateRecipeStatus,
    getStores, decideStore, getMessages, markMessageRead, getActivity, setUserSuspended,
} from '../controllers/adminController.js';
import { allOrders, exportOrders, adminUpdateStatus, markRefunded } from '../controllers/orderController.js';
import { adminComplaints, adminDecide } from '../controllers/complaintController.js';
import adminAuth from '../middleware/adminAuth.js';
import {
    validateRequest, recipeStatusSchema, storeDecisionSchema, idSchema, adminOrderStatusSchema, orderIdSchema, userSuspendSchema, complaintDecisionSchema,
} from '../middleware/validator.js';

const adminRouter = express.Router();

adminRouter.use(adminAuth);

adminRouter.get('/dashboard', dashboardStats);
adminRouter.get('/users', getUsers);
adminRouter.put('/user/suspend', validateRequest(userSuspendSchema), setUserSuspended);
adminRouter.get('/recipes', getAllRecipes);
adminRouter.put('/recipe/status', validateRequest(recipeStatusSchema), updateRecipeStatus);
adminRouter.get('/stores', getStores);
adminRouter.put('/store', validateRequest(storeDecisionSchema), decideStore);
adminRouter.get('/orders', allOrders);
adminRouter.get('/orders/export', exportOrders);
adminRouter.put('/order/status', validateRequest(adminOrderStatusSchema), adminUpdateStatus);
adminRouter.put('/order/refunded', validateRequest(orderIdSchema), markRefunded);
adminRouter.get('/complaints', adminComplaints);
adminRouter.put('/complaint', validateRequest(complaintDecisionSchema), adminDecide);
adminRouter.get('/messages', getMessages);
adminRouter.get('/activity', getActivity);
adminRouter.put('/message/read', validateRequest(idSchema), markMessageRead);

export default adminRouter;
