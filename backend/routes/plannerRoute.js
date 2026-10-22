import express from 'express';
import { createPlan, getPlan, setSlot, removeSlot } from '../controllers/plannerController.js';
import authUser from '../middleware/auth.js';
import { validateRequest, planSchema, setSlotSchema, removeSlotSchema } from '../middleware/validator.js';

const plannerRouter = express.Router();

plannerRouter.post('/create', authUser, validateRequest(planSchema), createPlan);
plannerRouter.get('/my-plan', authUser, getPlan);
plannerRouter.put('/slot', authUser, validateRequest(setSlotSchema), setSlot);
plannerRouter.delete('/slot', authUser, validateRequest(removeSlotSchema), removeSlot);

export default plannerRouter;
