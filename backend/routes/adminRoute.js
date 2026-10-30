import express from 'express';
import {
    dashboardStats, getUsers, getAllRecipes, updateRecipeStatus,
    getStores, decideStore, setStoreVerified, getMessages, markMessageRead, attentionCounts, replyToMessage, getActivity, setUserSuspended,
} from '../controllers/adminController.js';
import { allOrders, exportOrders, adminUpdateStatus, markRefunded } from '../controllers/orderController.js';
import { adminComplaints, adminDecide, complaintStatsByShop } from '../controllers/complaintController.js';
import { listBalances, storeEntries, recordPayment } from '../controllers/ledgerController.js';
import adminAuth from '../middleware/adminAuth.js';
import {
    validateRequest, messageReplySchema, recipeStatusSchema, storeDecisionSchema, idSchema, adminOrderStatusSchema, orderIdSchema, userSuspendSchema, complaintDecisionSchema, storeVerifySchema, payoutSchema,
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
adminRouter.put('/store/verify', validateRequest(storeVerifySchema), setStoreVerified);
adminRouter.get('/orders', allOrders);
adminRouter.get('/orders/export', exportOrders);
adminRouter.put('/order/status', validateRequest(adminOrderStatusSchema), adminUpdateStatus);
adminRouter.put('/order/refunded', validateRequest(orderIdSchema), markRefunded);
adminRouter.get('/complaints', adminComplaints);
adminRouter.get('/complaints/shops', complaintStatsByShop);
adminRouter.put('/complaint', validateRequest(complaintDecisionSchema), adminDecide);
adminRouter.get('/payouts', listBalances);
adminRouter.get('/payouts/:storeId', storeEntries);
adminRouter.post('/payouts', validateRequest(payoutSchema), recordPayment);
adminRouter.get('/counts', attentionCounts);
adminRouter.get('/messages', getMessages);
adminRouter.get('/activity', getActivity);
adminRouter.put('/message/read', validateRequest(idSchema), markMessageRead);
adminRouter.put('/message/reply', validateRequest(messageReplySchema), replyToMessage);

export default adminRouter;
