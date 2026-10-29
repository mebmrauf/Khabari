import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";

export const ACCOUNT_SUSPENDED = 'This account is suspended. Contact Khabari support.';

// Accepts the token from the `token` header (used by the apps) or a standard Bearer header
export const getRequestToken = (req) => {
    if (req.headers.token) return req.headers.token;
    const auth = req.headers.authorization;
    return auth?.startsWith('Bearer ') ? auth.slice(7) : null;
};

// Verifies a user token and loads the user, so role changes and deleted accounts take effect immediately
export const resolveUser = async (token) => {
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return null;
    }
    if (!decoded?.id || !mongoose.isValidObjectId(decoded.id)) return null;

    const user = await userModel.findById(decoded.id).select('role name emailVerified riderOf preferredLanguage tokenVersion suspended');
    // Tokens from before a password change no longer work (tokens older than this check count as version 0)
    if (!user || (decoded.v || 0) !== (user.tokenVersion || 0)) return null;
    return user ? { _id: user._id, role: user.role, name: user.name, emailVerified: user.emailVerified, riderOf: user.riderOf, preferredLanguage: user.preferredLanguage, suspended: user.suspended } : null;
};

const authUser = asyncHandler(async (req, res, next) => {
    const token = getRequestToken(req);
    if (!token) throw new HttpError(401, 'Not authorized, please log in');

    const user = await resolveUser(token);
    if (!user) throw new HttpError(401, 'Your session has expired, please log in again');
    if (user.suspended) throw new HttpError(403, ACCOUNT_SUSPENDED);

    if (req.headers['accept-language'] && user.preferredLanguage !== req.lang) {
        await userModel.updateOne({ _id: user._id }, { $set: { preferredLanguage: req.lang } });
        user.preferredLanguage = req.lang;
    }
    req.user = user;
    next();
});

// Sets req.user when a valid token is present, but lets anonymous requests through
export const optionalAuth = asyncHandler(async (req, res, next) => {
    const token = getRequestToken(req);
    const user = token ? await resolveUser(token) : null;
    if (user && !user.suspended) req.user = user;
    next();
});

// Must run after authUser
export const requireRole = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
        return next(new HttpError(403, 'You do not have permission to do this'));
    }
    next();
};

// Must run after authUser. Ordering, posting and shop actions need a verified email.
export const requireVerified = (req, res, next) => {
    if (!req.user?.emailVerified) {
        return next(new HttpError(403, 'Please verify your email address first'));
    }
    next();
};

export default authUser;
