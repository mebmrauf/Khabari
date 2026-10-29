import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";
import storeModel from "../models/storeModel.js";
import notificationModel from "../models/notificationModel.js";
import { khataCustomerModel } from "../models/khataModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { issueCode, consumeCode } from "../utils/verification.js";
import { emails } from "../utils/mailer.js";
import { ENV_ADMIN_ID, adminSecret } from "../middleware/adminAuth.js";
import { ACCOUNT_SUSPENDED } from "../middleware/auth.js";
import { verifyTotp } from "../utils/totp.js";
import pushSubscriptionModel from "../models/pushSubscriptionModel.js";
import { isPushEndpoint, MAX_DEVICES } from "../utils/push.js";

const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '7d';

// Closes the user's open live-update connections on every server; devices with a valid token reconnect
const endLiveSessions = (req, user) => req.app.get('io')?.in(user._id.toString()).disconnectSockets(true);

const createToken = (user) => jwt.sign({ id: user._id, role: user.role, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: TOKEN_TTL });

// Same message for unknown email and wrong password, so accounts can't be enumerated
const INVALID_CREDENTIALS = "Invalid email or password";

export const publicUser = (user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    phone: user.phone || '',
    role: user.role,
    points: user.points,
    address: user.address,
    savedAddresses: user.savedAddresses || [],
    preferences: user.preferences,
    riderOf: user.riderOf,
    createdAt: user.createdAt,
});

const assertPhoneAvailable = async (phone, userId) => {
    if (!phone) return;
    const taken = await userModel.exists({ phone, _id: { $ne: userId } });
    if (taken) throw new HttpError(409, "This phone number is already used by another account");
};

const sendVerificationCode = async (user) => {
    const code = await issueCode(user._id, 'verify-email');
    await emails.verificationCode(user, code);
};

//  Route for user login
const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await userModel.findOne({ email });
    const isMatch = user ? await bcrypt.compare(password, user.password) : false;
    if (!isMatch) throw new HttpError(401, INVALID_CREDENTIALS);
    if (user.suspended) throw new HttpError(403, ACCOUNT_SUSPENDED);

    if (req.headers['accept-language'] && user.preferredLanguage !== req.lang) {
        user.preferredLanguage = req.lang;
        await user.save();
    }
    res.json({ success: true, token: createToken(user), role: user.role, user: publicUser(user) });
});

// Route for user registration. The account works right away; email verification unlocks ordering and posting.
const registerUser = asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body;

    if (await userModel.exists({ email })) throw new HttpError(409, 'An account with this email already exists');
    await assertPhoneAvailable(phone);

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await userModel.create({ name, email, password: hashedPassword, phone, role: 'user', preferredLanguage: req.lang });
    await sendVerificationCode(user);

    res.status(201).json({
        success: true,
        message: `We sent a 6-digit code to ${email}`,
        token: createToken(user),
        role: user.role,
        user: publicUser(user),
    });
});

const verifyEmail = asyncHandler(async (req, res) => {
    const user = await userModel.findById(req.user._id);
    if (user.emailVerified) return res.json({ success: true, message: "Your email is already verified", user: publicUser(user) });

    await consumeCode(user._id, 'verify-email', req.body.code);
    user.emailVerified = true;
    await user.save();
    res.json({ success: true, message: "Email verified!", user: publicUser(user) });
});

const resendVerification = asyncHandler(async (req, res) => {
    const user = await userModel.findById(req.user._id);
    if (user.emailVerified) return res.json({ success: true, message: "Your email is already verified" });
    await sendVerificationCode(user);
    res.json({ success: true, message: `A new code was sent to ${user.email}` });
});

// Always answers the same way so it can't be used to find out which emails have accounts
const forgotPassword = asyncHandler(async (req, res) => {
    const user = await userModel.findOne({ email: req.body.email });
    if (user) {
        try {
            const code = await issueCode(user._id, 'reset-password');
            await emails.passwordResetCode({ ...user.toObject(), preferredLanguage: req.lang }, code);
        } catch (error) {
            if (error.status !== 429) throw error;
        }
    }
    res.json({ success: true, message: "If an account exists for that email, we sent it a reset code" });
});

const resetPassword = asyncHandler(async (req, res) => {
    const { email, code, newPassword } = req.body;
    const user = await userModel.findOne({ email });
    if (!user) throw new HttpError(400, "That code is not correct");

    await consumeCode(user._id, 'reset-password', code);
    user.password = await bcrypt.hash(newPassword, 10);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    // Receiving the code proves the user owns the address
    user.emailVerified = true;
    await user.save();
    endLiveSessions(req, user);
    res.json({ success: true, message: "Password updated. You can log in now.", token: createToken(user), user: publicUser(user) });
});

// Constant-time comparison, so response timing doesn't reveal how much of a guess was right
const sameText = (a, b) => crypto.timingSafeEqual(
    crypto.createHash('sha256').update(String(a)).digest(),
    crypto.createHash('sha256').update(String(b)).digest(),
);

// Route for admin login: only the account configured in .env
const adminLogin = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
    const stored = process.env.ADMIN_PASSWORD;

    const hashed = stored?.startsWith('$2');
    // A plain-text admin password is only for development; in production it must be a bcrypt hash
    if (stored && !hashed && process.env.NODE_ENV === 'production') {
        console.error('ADMIN_PASSWORD must be a bcrypt hash in production. Admin login is disabled. See backend/.env.example.');
        throw new HttpError(503, 'Admin login is not set up correctly');
    }
    if (adminEmail && stored && email === adminEmail) {
        const isMatch = hashed ? await bcrypt.compare(password, stored) : sameText(password, stored);
        if (isMatch) {
            // Two-step login: the password alone isn't enough when an authenticator secret is set
            const totpSecret = process.env.ADMIN_TOTP_SECRET;
            if (totpSecret && !verifyTotp(totpSecret, req.body.code)) {
                return res.status(401).json({ success: false, needsCode: true, message: req.body.code ? "That code is not correct" : "Enter the 6-digit code from your authenticator app" });
            }
            const token = jwt.sign(
                { id: ENV_ADMIN_ID, email: process.env.ADMIN_EMAIL, role: 'admin' },
                adminSecret(),
                { expiresIn: process.env.ADMIN_JWT_EXPIRES_IN || '12h' }
            );
            return res.json({ success: true, token });
        }
    }

    throw new HttpError(401, INVALID_CREDENTIALS);
});

// Route for getting user profile
const getUserProfile = asyncHandler(async (req, res) => {
    const user = await userModel.findById(req.user._id);
    if (!user) throw new HttpError(404, "User not found");
    res.json({ success: true, user: publicUser(user) });
});

// Name, phone, address and meal-planning preferences
const updateUserProfile = asyncHandler(async (req, res) => {
    const { name, phone, address, savedAddresses, preferences } = req.body;
    const user = await userModel.findById(req.user._id);

    if (name !== undefined) user.name = name;
    if (phone !== undefined) {
        await assertPhoneAvailable(phone, user._id);
        user.phone = phone || undefined;
    }
    if (address !== undefined) user.address = address;
    if (savedAddresses !== undefined) user.savedAddresses = savedAddresses;
    if (preferences !== undefined) user.preferences = preferences;

    await user.save();
    res.json({ success: true, message: "Profile updated successfully", user: publicUser(user) });
});

// Changing email requires the password and verifying the new address
const changeEmail = asyncHandler(async (req, res) => {
    const { newEmail, password } = req.body;
    const user = await userModel.findById(req.user._id);

    if (!await bcrypt.compare(password, user.password)) throw new HttpError(400, "Password is incorrect");
    if (newEmail === user.email) throw new HttpError(400, "That is already your email");
    if (await userModel.exists({ email: newEmail })) throw new HttpError(409, "An account with this email already exists");

    user.email = newEmail;
    user.emailVerified = false;
    await user.save();
    await sendVerificationCode(user);

    res.json({ success: true, message: `We sent a code to ${newEmail} to verify it`, user: publicUser(user) });
});

const changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = await userModel.findById(req.user._id);

    if (!await bcrypt.compare(currentPassword, user.password)) {
        throw new HttpError(400, "Current password is incorrect");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    // Logs out every other device (a stolen phone, a shared mess phone); this one gets a fresh token
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    endLiveSessions(req, user);
    res.json({ success: true, message: "Password changed successfully", token: createToken(user) });
});

// Route for getting user notifications
const getNotifications = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 30, maxLimit: 100 });
    const filter = { user: req.user._id };

    const [notifications, total, unread] = await Promise.all([
        notificationModel.find(filter).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        notificationModel.countDocuments(filter),
        notificationModel.countDocuments({ ...filter, isRead: false }),
    ]);

    res.json({ success: true, notifications, unread, pagination: paginationMeta(total, pagination) });
});

// Route for marking notifications as read
const markNotificationsRead = asyncHandler(async (req, res) => {
    await notificationModel.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    res.json({ success: true, message: "Notifications marked as read" });
});

// The public key browsers need to subscribe; null when push isn't set up (the app then doesn't offer it)
const getPushKey = (req, res) => res.json({ success: true, key: process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PUBLIC_KEY || null : null });

// Saves this device for the signed-in user; sent again on each visit, so a shared phone follows its current user
const subscribePush = asyncHandler(async (req, res) => {
    const { endpoint, keys, lang = 'en' } = req.body;
    if (!isPushEndpoint(endpoint)) throw new HttpError(400, "This browser's notification service isn't supported");
    await pushSubscriptionModel.updateOne({ endpoint }, { user: req.user._id, keys, lang }, { upsert: true });
    // Keep the newest devices only, so one account can't make every notification fan out without limit
    const stale = await pushSubscriptionModel.find({ user: req.user._id }).sort({ updatedAt: -1 }).skip(MAX_DEVICES).select('_id').lean();
    if (stale.length) await pushSubscriptionModel.deleteMany({ _id: { $in: stale.map(s => s._id) } });
    res.json({ success: true });
});

// No sign-in needed: the endpoint is a secret only that browser knows, and logging out has already dropped the token
const unsubscribePush = asyncHandler(async (req, res) => {
    if (typeof req.body.endpoint === 'string') await pushSubscriptionModel.deleteOne({ endpoint: req.body.endpoint });
    res.json({ success: true });
});

// Balances shops have recorded for this customer in their baki khata
const getMyKhata = asyncHandler(async (req, res) => {
    const accounts = await khataCustomerModel.find({ user: req.user._id }).populate('store', 'storeName phone');
    res.json({ success: true, accounts });
});

// Shops that have invited this user to deliver for them
const getRiderInvites = asyncHandler(async (req, res) => {
    const stores = await storeModel.find({ 'riderInvites.user': req.user._id, status: 'Active' }).select('storeName address phone');
    res.json({ success: true, invites: stores });
});

export {
    loginUser, registerUser, verifyEmail, resendVerification, forgotPassword, resetPassword, adminLogin,
    getUserProfile, updateUserProfile, changeEmail, changePassword, getNotifications, markNotificationsRead,
    getMyKhata, getRiderInvites, getPushKey, subscribePush, unsubscribePush,
};
