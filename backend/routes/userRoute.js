import express from 'express';
import {
    loginUser, registerUser, verifyEmail, resendVerification, forgotPassword, resetPassword, adminLogin,
    getUserProfile, updateUserProfile, changeEmail, changePassword, getNotifications, markNotificationsRead,
    getMyKhata, getRiderInvites, getPushKey, subscribePush, unsubscribePush,
} from '../controllers/userController.js';
import {
    validateRequest, registerSchema, loginSchema, codeSchema, forgotPasswordSchema, resetPasswordSchema,
    profileUpdateSchema, changeEmailSchema, changePasswordSchema, adminLoginSchema, pushSubscriptionSchema } from '../middleware/validator.js';
import { authLimiter, emailLimiter, accountLimiter, resendLimiter, credentialLimiter, resetCodeDailyLimiter, verifyCodeDailyLimiter } from '../middleware/rateLimits.js';
import authUser from '../middleware/auth.js';

const userRouter = express.Router();

userRouter.post('/register', authLimiter, validateRequest(registerSchema), registerUser);
userRouter.post('/login', authLimiter, credentialLimiter, validateRequest(loginSchema), loginUser);
userRouter.post('/admin', authLimiter, credentialLimiter, validateRequest(adminLoginSchema), adminLogin);

userRouter.post('/verify-email', authUser, accountLimiter, verifyCodeDailyLimiter, validateRequest(codeSchema), verifyEmail);
userRouter.post('/resend-verification', authUser, resendLimiter, resendVerification);
userRouter.post('/forgot-password', authLimiter, emailLimiter, validateRequest(forgotPasswordSchema), forgotPassword);
userRouter.post('/reset-password', authLimiter, credentialLimiter, resetCodeDailyLimiter, validateRequest(resetPasswordSchema), resetPassword);

userRouter.get('/profile', authUser, getUserProfile);
userRouter.put('/profile', authUser, validateRequest(profileUpdateSchema), updateUserProfile);
userRouter.put('/email', authUser, accountLimiter, validateRequest(changeEmailSchema), changeEmail);
userRouter.put('/password', authUser, accountLimiter, validateRequest(changePasswordSchema), changePassword);

userRouter.get('/notifications', authUser, getNotifications);
userRouter.put('/notifications/read', authUser, markNotificationsRead);
userRouter.get('/push/key', getPushKey);
userRouter.post('/push/subscribe', authUser, validateRequest(pushSubscriptionSchema), subscribePush);
userRouter.post('/push/unsubscribe', unsubscribePush);

userRouter.get('/khata', authUser, getMyKhata);
userRouter.get('/rider-invites', authUser, getRiderInvites);

export default userRouter;
