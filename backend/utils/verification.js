import crypto from 'crypto';
import verificationCodeModel from '../models/verificationCodeModel.js';
import HttpError from './httpError.js';
import {
    VERIFICATION_CODE_TTL_MINUTES, VERIFICATION_RESEND_COOLDOWN_SECONDS, VERIFICATION_MAX_ATTEMPTS,
} from '../config/constants.js';

const hashCode = (code) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(code).digest('hex');

// Creates a fresh 6-digit code for the user (replacing any previous one) and returns it
export const issueCode = async (userId, purpose) => {
    const existing = await verificationCodeModel.findOne({ user: userId, purpose });
    if (existing && Date.now() - existing.createdAt.getTime() < VERIFICATION_RESEND_COOLDOWN_SECONDS * 1000) {
        throw new HttpError(429, `Please wait a minute before asking for another code`);
    }

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    await verificationCodeModel.deleteMany({ user: userId, purpose });
    await verificationCodeModel.create({
        user: userId,
        purpose,
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000),
    });
    return code;
};

// Checks a code; it can be used once and only a few wrong guesses are allowed
export const consumeCode = async (userId, purpose, code) => {
    const record = await verificationCodeModel.findOne({ user: userId, purpose });
    if (!record || record.expiresAt < new Date()) throw new HttpError(400, "This code has expired. Ask for a new one.");
    if (record.attempts >= VERIFICATION_MAX_ATTEMPTS) throw new HttpError(429, "Too many wrong attempts. Ask for a new code.");

    const matches = crypto.timingSafeEqual(Buffer.from(hashCode(code)), Buffer.from(record.codeHash));
    if (!matches) {
        await verificationCodeModel.updateOne({ _id: record._id }, { $inc: { attempts: 1 } });
        throw new HttpError(400, "That code is not correct");
    }
    await record.deleteOne();
};
