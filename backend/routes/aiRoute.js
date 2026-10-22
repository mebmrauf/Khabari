import express from 'express';
import { suggestPlan, suggestVariety, refinePlan } from '../controllers/aiController.js';
import authUser from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimits.js';
import { validateRequest, suggestPlanSchema, refinePlanSchema, suggestVarietySchema } from '../middleware/validator.js';

const aiRouter = express.Router();

aiRouter.post('/suggest-plan', authUser, aiLimiter, validateRequest(suggestPlanSchema), suggestPlan);
aiRouter.post('/refine-plan', authUser, aiLimiter, validateRequest(refinePlanSchema), refinePlan);
aiRouter.post('/suggest-variety', authUser, validateRequest(suggestVarietySchema), suggestVariety);

export default aiRouter;
