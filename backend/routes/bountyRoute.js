import express from 'express';
import { createBounty, getBounties, submitRecipe, acceptSubmission, cancelBounty } from '../controllers/bountyController.js';
import authUser, { requireVerified } from '../middleware/auth.js';
import { validateRequest, bountySchema, bountySubmitSchema, bountyAcceptSchema, bountyIdSchema } from '../middleware/validator.js';

const bountyRouter = express.Router();

bountyRouter.get('/', getBounties);
bountyRouter.post('/create', authUser, requireVerified, validateRequest(bountySchema), createBounty);
bountyRouter.post('/submit', authUser, requireVerified, validateRequest(bountySubmitSchema), submitRecipe);
bountyRouter.post('/accept', authUser, validateRequest(bountyAcceptSchema), acceptSubmission);
bountyRouter.post('/cancel', authUser, validateRequest(bountyIdSchema), cancelBounty);

export default bountyRouter;
