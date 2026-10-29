import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app.js';

// These tests only cover behaviour that is decided before the database is touched
// (routing, auth, validation), so they run without MongoDB.

describe('API basics', () => {
    it('returns API Working on GET /', async () => {
        const res = await request(app).get('/');
        expect(res.statusCode).toBe(200);
        expect(res.text).toBe('API Working');
    });

    it('returns a JSON 404 for unknown routes', async () => {
        const res = await request(app).get('/api/does-not-exist');
        expect(res.statusCode).toBe(404);
        expect(res.body.success).toBe(false);
    });

    it('returns delivery and service fees', async () => {
        const res = await request(app).get('/api/order/fees');
        expect(res.statusCode).toBe(200);
        expect(res.body).toMatchObject({ success: true, serviceFee: expect.any(Number), pointValue: expect.any(Number) });
    });

    it('rejects malformed JSON with 400', async () => {
        const res = await request(app).post('/api/user/login').set('Content-Type', 'application/json').send('{bad json');
        expect(res.statusCode).toBe(400);
    });
});

describe('Validation', () => {
    it('rejects registration with a short password', async () => {
        const res = await request(app).post('/api/user/register').send({ name: 'Test', email: 'test@example.com', password: '123' });
        expect(res.statusCode).toBe(400);
        expect(res.body.message).toMatch(/password/i);
    });

    it('rejects login with an invalid email', async () => {
        const res = await request(app).post('/api/user/login').send({ email: 'not-an-email', password: 'x' });
        expect(res.statusCode).toBe(400);
    });

    it('rejects an incomplete contact message', async () => {
        const res = await request(app).post('/api/contact').send({ name: 'A', email: 'a@b.com' });
        expect(res.statusCode).toBe(400);
        expect(res.body.success).toBe(false);
    });
});

describe('Authentication', () => {
    const protectedRoutes = [
        ['get', '/api/user/profile'],
        ['get', '/api/order/my'],
        ['post', '/api/order/place'],
        ['get', '/api/cart/my-cart'],
        ['get', '/api/rider/deliveries'],
        ['get', '/api/shopkeeper/store'],
        ['post', '/api/shopkeeper/apply'],
        ['post', '/api/ai/suggest-plan'],
        ['post', '/api/payment/init'],
        ['post', '/api/user/verify-email'],
    ];

    it.each(protectedRoutes)('%s %s requires a user token', async (method, path) => {
        const res = await request(app)[method](path);
        expect(res.statusCode).toBe(401);
    });

    it('rejects a token signed with the wrong secret', async () => {
        const token = jwt.sign({ id: '0123456789abcdef01234567', role: 'user' }, 'wrong-secret');
        const res = await request(app).get('/api/user/profile').set('token', token);
        expect(res.statusCode).toBe(401);
    });

    it.each([
        ['get', '/api/admin/dashboard'],
        ['get', '/api/admin/orders'],
        ['put', '/api/admin/store'],
        ['post', '/api/product/add'],
        ['post', '/api/category/add'],
    ])('%s %s requires an admin token', async (method, path) => {
        const res = await request(app)[method](path);
        expect(res.statusCode).toBe(401);
    });

    it('requires a location to find nearby shops', async () => {
        const res = await request(app).get('/api/stores/nearby');
        expect(res.statusCode).toBe(400);
    });

    it('rejects a user token on admin routes', async () => {
        const token = jwt.sign({ id: '0123456789abcdef01234567', role: 'user' }, process.env.JWT_SECRET);
        const res = await request(app).get('/api/admin/dashboard').set('token', token);
        expect(res.statusCode).toBe(403);
    });
});

describe('Mess', () => {
    it('requires login', async () => {
        const res = await request(app).get('/api/mess');
        expect(res.statusCode).toBe(401);
    });
});

describe('Login tokens after a password change', () => {
    it('rejects a token from before the change', async () => {
        const { resolveUser } = await import('../middleware/auth.js');
        const { default: userModel } = await import('../models/userModel.js');
        const id = '6ad9c92cc07053ffe263156f';
        const findById = jest.spyOn(userModel, 'findById').mockReturnValue({ select: async () => ({ _id: id, role: 'user', name: 'A', tokenVersion: 1 }) });
        try {
            const old = jwt.sign({ id, role: 'user' }, process.env.JWT_SECRET);
            const stale = jwt.sign({ id, role: 'user', v: 0 }, process.env.JWT_SECRET);
            const fresh = jwt.sign({ id, role: 'user', v: 1 }, process.env.JWT_SECRET);
            expect(await resolveUser(old)).toBeNull();
            expect(await resolveUser(stale)).toBeNull();
            expect(await resolveUser(fresh)).toMatchObject({ role: 'user' });
        } finally {
            findById.mockRestore();
        }
    });
});

describe('Rejected uploads', () => {
    it('delete the temp files', async () => {
        const fs = await import('fs');
        const os = await import('os');
        const path = await import('path');
        const before = new Set(fs.readdirSync(os.tmpdir()));
        process.env.ADMIN_EMAIL ||= 'admin@example.com';
        const adminToken = jwt.sign({ id: 'env-admin', role: 'admin', email: process.env.ADMIN_EMAIL }, process.env.JWT_SECRET);
        // Fails validation (no name), after multer has already saved the photo
        const res = await request(app).post('/api/product/add').set('token', adminToken)
            .attach('image1', Buffer.from([0xff, 0xd8, 0xff, 0xd9]), { filename: 'x.jpg', contentType: 'image/jpeg' });
        expect(res.statusCode).toBe(400); // reached validation, so multer had saved the file
        await new Promise(resolve => setTimeout(resolve, 100));
        const leftover = fs.readdirSync(os.tmpdir()).filter(f => !before.has(f) && /^\d+-[0-9a-f-]{36}\.jpg$/.test(f));
        expect(leftover).toEqual([]);
        leftover.forEach(f => fs.unlinkSync(path.join(os.tmpdir(), f)));
    });
});

describe('Admin login', () => {
    it('is refused in production while ADMIN_PASSWORD is plain text', async () => {
        const saved = { env: process.env.NODE_ENV, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
        Object.assign(process.env, { NODE_ENV: 'production', ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'plain-text-password' });
        try {
            const res = await request(app).post('/api/user/admin').send({ email: 'admin@example.com', password: 'plain-text-password' });
            expect(res.statusCode).toBe(503);
        } finally {
            Object.assign(process.env, { NODE_ENV: saved.env, ADMIN_EMAIL: saved.email ?? '', ADMIN_PASSWORD: saved.password ?? '' });
        }
    });
});

describe('Admin two-step login', () => {
    it('asks for the authenticator code, refuses a wrong one, accepts the right one', async () => {
        const { totp, base32Encode } = await import('../utils/totp.js');
        const secret = base32Encode(Buffer.from('khabari-admin-secret'));
        const saved = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, totp: process.env.ADMIN_TOTP_SECRET };
        Object.assign(process.env, { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'dev-password', ADMIN_TOTP_SECRET: secret });
        try {
            const login = (code) => request(app).post('/api/user/admin').send({ email: 'admin@example.com', password: 'dev-password', ...(code && { code }) });
            const noCode = await login();
            expect(noCode.statusCode).toBe(401);
            expect(noCode.body.needsCode).toBe(true);
            const wrong = await login(totp(secret) === '000000' ? '111111' : '000000');
            expect(wrong.statusCode).toBe(401);
            const right = await login(totp(secret));
            expect(right.statusCode).toBe(200);
            expect(right.body.token).toBeTruthy();
        } finally {
            Object.assign(process.env, { ADMIN_EMAIL: saved.email ?? '', ADMIN_PASSWORD: saved.password ?? '', ADMIN_TOTP_SECRET: saved.totp ?? '' });
        }
    });
});

describe('push subscriptions', () => {
    it('only accept browser push services as endpoints', async () => {
        const { isPushEndpoint } = await import('../utils/push.js');
        expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
        expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
        expect(isPushEndpoint('https://web.push.apple.com/abc')).toBe(true);
        expect(isPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
        expect(isPushEndpoint('https://169.254.169.254/latest/meta-data')).toBe(false);
        expect(isPushEndpoint('https://fcm.googleapis.com.evil.example/x')).toBe(false);
        expect(isPushEndpoint('https://evilpush.apple.com.example/x')).toBe(false);
        expect(isPushEndpoint('not a url')).toBe(false);
    });
});
