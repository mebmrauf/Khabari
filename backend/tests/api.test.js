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
