import express from 'express';
import {
    loginUser, registerUser, verifyEmail, resendVerification, forgotPassword, resetPassword, adminLogin,
    getUserProfile, updateUserProfile, changeEmail, changePassword, getNotifications, markNotificationsRead,
    getMyKhata, getRiderInvites,
} from '../controllers/userController.js';
import {
    validateRequest, registerSchema, loginSchema, codeSchema, forgotPasswordSchema, resetPasswordSchema,
    profileUpdateSchema, changeEmailSchema, changePasswordSchema,
} from '../middleware/validator.js';
import { authLimiter, emailLimiter } from '../middleware/rateLimits.js';
import authUser from '../middleware/auth.js';

const userRouter = express.Router();

userRouter.post('/register', authLimiter, validateRequest(registerSchema), registerUser);
userRouter.post('/login', authLimiter, validateRequest(loginSchema), loginUser);
userRouter.post('/admin', authLimiter, validateRequest(loginSchema), adminLogin);

userRouter.post('/verify-email', authUser, authLimiter, validateRequest(codeSchema), verifyEmail);
userRouter.post('/resend-verification', authUser, emailLimiter, resendVerification);
userRouter.post('/forgot-password', emailLimiter, validateRequest(forgotPasswordSchema), forgotPassword);
userRouter.post('/reset-password', authLimiter, validateRequest(resetPasswordSchema), resetPassword);

userRouter.get('/profile', authUser, getUserProfile);
userRouter.put('/profile', authUser, validateRequest(profileUpdateSchema), updateUserProfile);
userRouter.put('/email', authUser, authLimiter, validateRequest(changeEmailSchema), changeEmail);
userRouter.put('/password', authUser, authLimiter, validateRequest(changePasswordSchema), changePassword);

userRouter.get('/notifications', authUser, getNotifications);
userRouter.put('/notifications/read', authUser, markNotificationsRead);

userRouter.get('/khata', authUser, getMyKhata);
userRouter.get('/rider-invites', authUser, getRiderInvites);

export default userRouter;
