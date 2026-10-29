import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const defaults = {
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many requests, please try again later' },
    skip: () => process.env.NODE_ENV === 'test',
};

export const globalLimiter = rateLimit({ ...defaults, windowMs: 15 * 60 * 1000, limit: 600 });

// Login / register per IP: loose, because one carrier IP can be thousands of people (CGNAT);
// it only stops a single machine hammering. Password guessing is limited per account below.
export const authLimiter = rateLimit({ ...defaults, windowMs: 15 * 60 * 1000, limit: 300 });

// Password or reset-code guesses against one account, from any number of IPs
export const credentialLimiter = rateLimit({
    ...defaults,
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => `email:${String(req.body?.email || '').trim().toLowerCase()}`,
});

// Signed-in actions are limited per account, not per IP: Bangladeshi mobile carriers put thousands of
// users behind one IP (CGNAT), so an IP limit blocks real users and barely slows an attacker with many IPs.
const perUser = (req) => req.user?._id?.toString() || ipKeyGenerator(req.ip);

// AI calls cost money
export const aiLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 30, keyGenerator: perUser });

// Entering a verification code or changing email/password while signed in
export const accountLimiter = rateLimit({ ...defaults, windowMs: 15 * 60 * 1000, limit: 20, keyGenerator: perUser });

// Asking for a new verification code (each one is an email we pay for)
export const resendLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 5, keyGenerator: perUser });

// Sending verification and reset emails
export const emailLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 10 });

export const contactLimiter = rateLimit({ ...defaults, windowMs: 60 * 60 * 1000, limit: 5 });
