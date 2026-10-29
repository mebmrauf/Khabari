import jwt from 'jsonwebtoken';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';
import { getRequestToken } from './auth.js';
import adminLogModel from '../models/adminLogModel.js';

export const ENV_ADMIN_ID = 'env-admin';

// Admin tokens can move money, so they can be signed with their own secret; a leaked customer
// secret then can't forge an admin login. Falls back to JWT_SECRET when not set.
export const adminSecret = () => process.env.ADMIN_JWT_SECRET || process.env.JWT_SECRET;

// Records each successful admin change once the response is sent
const logChange = (req, res) => {
    res.on('finish', () => {
        if (res.statusCode >= 400) return;
        const { password, ...body } = req.body || {};
        adminLogModel.create({
            action: `${req.method} ${req.baseUrl}${req.path}`,
            target: String(body.orderId || body.id || body.storeId || body.recipeId || req.params?.id || ''),
            details: JSON.stringify(body).slice(0, 1000),
            ip: req.ip || '',
        }).catch(error => console.error('Admin log failed:', error.message));
    });
};

// There is a single admin: the account configured with ADMIN_EMAIL / ADMIN_PASSWORD
const adminAuth = asyncHandler(async (req, res, next) => {
    const token = getRequestToken(req);
    if (!token) throw new HttpError(401, 'Not authorized, please log in');

    let decoded;
    try {
        decoded = jwt.verify(token, adminSecret());
    } catch {
        throw new HttpError(401, 'Your session has expired, please log in again');
    }
    if (decoded?.role !== 'admin' || decoded.id !== ENV_ADMIN_ID) throw new HttpError(403, 'Admin access required');
    if (decoded.email !== process.env.ADMIN_EMAIL) throw new HttpError(401, 'Admin account has changed, please log in again');

    req.user = { _id: null, role: 'admin' };
    if (req.method !== 'GET') logChange(req, res);
    next();
});

export default adminAuth;
