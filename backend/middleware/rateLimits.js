import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import jwt from 'jsonwebtoken';
import { rateLimitRedis } from '../config/redis.js';
import { getRequestToken } from './auth.js';

// Bangladeshi mobile carriers put thousands of users behind one IP (CGNAT), so limits are counted
// per account or email wherever possible; per-IP limits are loose and only stop one machine hammering.
// Large floods are for the CDN/WAF (Cloudflare) in front of the API, not for these limits.

// With Redis the counts are shared by every API server and survive deploys; without it each server
// counts on its own (fine for one server). If Redis is down, requests are let through, not blocked.
// While Redis is down every request would log the store error; one line a minute is enough
let lastStoreError = 0;
const logger = {
    warn: console.warn,
    error: (...args) => {
        if (Date.now() - lastStoreError < 60_000) return;
        lastStoreError = Date.now();
        console.error(...args);
    },
};

const limiter = (name, options) => {
    const redis = rateLimitRedis();
    const store = redis && new RedisStore({ prefix: `rl:${name}:`, sendCommand: (...args) => redis.call(...args) });
    // The store loads its scripts at startup; if Redis is down then, those promises reject unhandled
    // and Node exits. Mark them handled: later requests retry the load and fail open (passOnStoreError).
    store?.incrementScriptSha.catch(() => {});
    store?.getScriptSha.catch(() => {});
    return rateLimit({
        standardHeaders: true,
        legacyHeaders: false,
        message: { success: false, message: 'Too many requests, please try again later' },
        skip: () => process.env.NODE_ENV === 'test',
        passOnStoreError: true,
        logger,
        ...(store && { store }),
        ...options,
    });
};

const ip = (req) => ipKeyGenerator(req.ip);
const perUser = (req) => req.user?._id?.toString() || ip(req);
const perEmail = (req) => `email:${String(req.body?.email || '').trim().toLowerCase()}`;

// Runs before authUser, so it reads the token itself. Only a correctly signed token gets its own
// bucket; a made-up token falls back to the IP, so random tokens can't be used to dodge the limit.
const tokenUser = (req) => {
    if (req.rateLimitUser !== undefined) return req.rateLimitUser;
    const token = getRequestToken(req);
    try {
        req.rateLimitUser = token ? jwt.verify(token, process.env.JWT_SECRET).id || null : null;
    } catch {
        req.rateLimitUser = null;
    }
    return req.rateLimitUser;
};

// Every API request: per signed-in user, or a much larger allowance per IP for guests
export const globalLimiter = limiter('global', {
    windowMs: 15 * 60 * 1000,
    keyGenerator: (req) => {
        const userId = tokenUser(req);
        return userId ? `user:${userId}` : `ip:${ip(req)}`;
    },
    limit: (req) => tokenUser(req) ? 1000 : 5000,
});

// Login / register per IP (loose); password guessing is limited per account below
export const authLimiter = limiter('auth', { windowMs: 15 * 60 * 1000, limit: 300, keyGenerator: ip });

// Password or reset-code guesses against one account, from any number of IPs
export const credentialLimiter = limiter('credential', { windowMs: 15 * 60 * 1000, limit: 10, keyGenerator: perEmail });

// 6-digit codes: each code allows a few wrong guesses, but asking for a new code starts over, so
// without a daily cap one account's code could be guessed thousands of times a day
export const resetCodeDailyLimiter = limiter('reset-day', { windowMs: 24 * 60 * 60 * 1000, limit: 30, keyGenerator: perEmail });
export const verifyCodeDailyLimiter = limiter('verify-day', { windowMs: 24 * 60 * 60 * 1000, limit: 30, keyGenerator: perUser });

// AI calls cost money
export const aiLimiter = limiter('ai', { windowMs: 60 * 60 * 1000, limit: 30, keyGenerator: perUser });

// Entering a verification code or changing email/password while signed in
export const accountLimiter = limiter('account', { windowMs: 15 * 60 * 1000, limit: 20, keyGenerator: perUser });

// Asking for a new verification code (each one is an email we pay for)
export const resendLimiter = limiter('resend', { windowMs: 60 * 60 * 1000, limit: 5, keyGenerator: perUser });

// Password reset emails, per address
export const emailLimiter = limiter('email', { windowMs: 60 * 60 * 1000, limit: 5, keyGenerator: perEmail });

// shortcut: per IP, so busy carrier IPs share 5 messages an hour; add a captcha (Turnstile) and raise it when contact traffic grows
export const contactLimiter = limiter('contact', { windowMs: 60 * 60 * 1000, limit: 5, keyGenerator: ip });
