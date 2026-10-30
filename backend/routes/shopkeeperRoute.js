import express from 'express';
import {
    applyForShop, getMyApplication, getStore, updateSettings,
    setInventoryItem, bulkUpdateInventory, removeInventoryItem,
    inviteRider, createRiderLink, cancelRiderInvite, removeRider,
    getOrders, acceptOrder, adjustOrder, addPackingPhoto, rejectOrder, assignRider, updateOrderStatus,
    cashSummary, settleCash, getStats,
    listKhata, addKhataCustomer, getKhataEntries, addKhataEntry,
    reviewStore,
} from '../controllers/shopkeeperController.js';
import { shopComplaints, shopReply } from '../controllers/complaintController.js';
import { myLedger } from '../controllers/ledgerController.js';
import authUser, { requireRole, requireVerified } from '../middleware/auth.js';
import upload from '../middleware/multer.js';
import {
    validateRequest, shopApplicationSchema, shopSettingsSchema, inventoryItemSchema, inventoryBulkSchema, productIdSchema,
    riderInviteSchema, riderIdSchema, acceptOrderSchema, adjustOrderSchema, orderIdSchema, complaintDecisionSchema, rejectOrderSchema, assignRiderSchema, shopOrderStatusSchema,
    khataCustomerSchema, khataEntrySchema, reviewSchema,
} from '../middleware/validator.js';

const shopkeeperRouter = express.Router();

// Customers
shopkeeperRouter.post('/apply', authUser, requireVerified, upload.array('photos', 3), validateRequest(shopApplicationSchema), applyForShop);
shopkeeperRouter.get('/application', authUser, getMyApplication);
shopkeeperRouter.post('/review', authUser, validateRequest(reviewSchema), reviewStore);

// Approved shopkeepers
const shopkeeper = [authUser, requireRole('shopkeeper')];
shopkeeperRouter.get('/store', shopkeeper, getStore);
shopkeeperRouter.put('/store', shopkeeper, validateRequest(shopSettingsSchema), updateSettings);

shopkeeperRouter.put('/inventory/item', shopkeeper, validateRequest(inventoryItemSchema), setInventoryItem);
shopkeeperRouter.put('/inventory', shopkeeper, validateRequest(inventoryBulkSchema), bulkUpdateInventory);
shopkeeperRouter.delete('/inventory/item', shopkeeper, validateRequest(productIdSchema), removeInventoryItem);

shopkeeperRouter.post('/riders/invite', shopkeeper, validateRequest(riderInviteSchema), inviteRider);
shopkeeperRouter.post('/riders/link', shopkeeper, createRiderLink);
shopkeeperRouter.delete('/riders/invite', shopkeeper, validateRequest(riderIdSchema), cancelRiderInvite);
shopkeeperRouter.delete('/riders', shopkeeper, validateRequest(riderIdSchema), removeRider);

shopkeeperRouter.get('/orders', shopkeeper, getOrders);
shopkeeperRouter.put('/orders/accept', shopkeeper, validateRequest(acceptOrderSchema), acceptOrder);
shopkeeperRouter.post('/orders/photo', shopkeeper, upload.single('photo'), validateRequest(orderIdSchema), addPackingPhoto);
shopkeeperRouter.put('/orders/adjust', shopkeeper, validateRequest(adjustOrderSchema), adjustOrder);
shopkeeperRouter.get('/complaints', shopkeeper, shopComplaints);
shopkeeperRouter.put('/complaints/reply', shopkeeper, validateRequest(complaintDecisionSchema), shopReply);
shopkeeperRouter.put('/orders/reject', shopkeeper, validateRequest(rejectOrderSchema), rejectOrder);
shopkeeperRouter.put('/orders/assign', shopkeeper, validateRequest(assignRiderSchema), assignRider);
shopkeeperRouter.put('/orders/status', shopkeeper, validateRequest(shopOrderStatusSchema), updateOrderStatus);

shopkeeperRouter.get('/cash', shopkeeper, cashSummary);
shopkeeperRouter.get('/ledger', shopkeeper, myLedger);
shopkeeperRouter.post('/cash/settle', shopkeeper, validateRequest(riderIdSchema), settleCash);
shopkeeperRouter.get('/stats', shopkeeper, getStats);

shopkeeperRouter.get('/khata', shopkeeper, listKhata);
shopkeeperRouter.post('/khata/customer', shopkeeper, validateRequest(khataCustomerSchema), addKhataCustomer);
shopkeeperRouter.get('/khata/:customerId', shopkeeper, getKhataEntries);
shopkeeperRouter.post('/khata/entry', shopkeeper, validateRequest(khataEntrySchema), addKhataEntry);

export default shopkeeperRouter;
