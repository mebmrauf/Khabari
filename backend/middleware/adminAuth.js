import jwt from 'jsonwebtoken';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';
import { getRequestToken } from './auth.js';

export const ENV_ADMIN_ID = 'env-admin';

// There is a single admin: the account configured with ADMIN_EMAIL / ADMIN_PASSWORD
const adminAuth = asyncHandler(async (req, res, next) => {
    const token = getRequestToken(req);
    if (!token) throw new HttpError(401, 'Not authorized, please log in');

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        throw new HttpError(401, 'Your session has expired, please log in again');
    }
    if (decoded?.role !== 'admin' || decoded.id !== ENV_ADMIN_ID) throw new HttpError(403, 'Admin access required');
    if (decoded.email !== process.env.ADMIN_EMAIL) throw new HttpError(401, 'Admin account has changed, please log in again');

    req.user = { _id: null, role: 'admin' };
    next();
});

export default adminAuth;
