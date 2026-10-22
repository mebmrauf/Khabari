import express from 'express';
import { sendMessage } from '../controllers/contactController.js';
import { contactLimiter } from '../middleware/rateLimits.js';
import { validateRequest, contactSchema } from '../middleware/validator.js';

const contactRouter = express.Router();

contactRouter.post('/', contactLimiter, validateRequest(contactSchema), sendMessage);

export default contactRouter;
