import express from 'express';
import { initPayment, paymentSuccess, paymentFail, paymentCancel, paymentIpn } from '../controllers/paymentController.js';
import authUser from '../middleware/auth.js';
import { validateRequest, paymentInitSchema } from '../middleware/validator.js';

const paymentRouter = express.Router();

paymentRouter.post('/init', authUser, validateRequest(paymentInitSchema), initPayment);

// Called by SSLCommerz with form-encoded bodies
const form = express.urlencoded({ extended: false, limit: '100kb' });
paymentRouter.post('/success', form, paymentSuccess);
paymentRouter.post('/fail', form, paymentFail);
paymentRouter.post('/cancel', form, paymentCancel);
paymentRouter.post('/ipn', form, paymentIpn);

export default paymentRouter;
