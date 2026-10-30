import express from 'express';
import { riderLinkInfo, acceptRiderLink, acceptInvite, declineInvite, myDeliveries, updateDeliveryStatus } from '../controllers/riderController.js';
import authUser, { requireRole } from '../middleware/auth.js';
import { validateRequest, storeIdSchema, riderStatusSchema, riderLinkSchema } from '../middleware/validator.js';

const riderRouter = express.Router();

riderRouter.get('/link/:code', riderLinkInfo);
riderRouter.post('/link/accept', authUser, validateRequest(riderLinkSchema), acceptRiderLink);
riderRouter.post('/accept', authUser, validateRequest(storeIdSchema), acceptInvite);
riderRouter.post('/decline', authUser, validateRequest(storeIdSchema), declineInvite);

const rider = [authUser, requireRole('delivery')];
riderRouter.get('/deliveries', rider, myDeliveries);
riderRouter.put('/status', rider, validateRequest(riderStatusSchema), updateDeliveryStatus);

export default riderRouter;
