import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const defaults = {
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later' },
    skip: () => process.env.NODE_ENV === 'test',
};

export const globalLimiter = rateLimit({ ...defaults, windowMs: 15 * 60 * 1000, limit: 600 });

// Login / register: slows down password guessing
export const authLimiter = rateLimit({ ...defaults, windowMs: 15 * 60 * 1000, limit: 20 });

// AI calls cost money, so they are limited per user rather than per IP
export const aiLimiter = rateLimit({
    ...defaults,
    windowMs: 60 * 60 * 1000,
    limit: 30,
    keyGenerator: (req) => req.user?._id?.toString() || ipKeyGenerator(req.ip),
});

// Sending verification and reset emails
export const emailLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 10 });

export const contactLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 5 });
