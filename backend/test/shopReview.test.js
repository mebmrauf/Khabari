import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.DOTENV_CONFIG_PATH = '/dev/null';
process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017';
process.env.MONGODB_DB ??= 'khabari_test';
process.env.JWT_SECRET ??= 'backend-test-only-secret';
process.env.REDIS_URL = '';
process.env.RUN_WORKERS = 'false';

const mongoHost = new URL(process.env.MONGODB_URI).hostname;
if (!['127.0.0.1', 'localhost', '[::1]'].includes(mongoHost) || process.env.MONGODB_DB !== 'khabari_test') {
    throw new Error('Backend tests require the local khabari_test MongoDB database');
}

const [{ default: app }, { default: userModel }, { default: storeModel }, { default: orderModel }, { default: reviewModel }] = await Promise.all([
    import('../app.js'),
    import('../models/userModel.js'),
    import('../models/storeModel.js'),
    import('../models/orderModel.js'),
    import('../models/reviewModel.js'),
]);

let server;
let apiUrl;

before(async () => {
    await mongoose.connect(process.env.MONGODB_URI, {
        dbName: process.env.MONGODB_DB,
        serverSelectionTimeoutMS: 5000,
    });
    await mongoose.connection.dropDatabase();
    await Promise.all([userModel, storeModel, orderModel, reviewModel].map(model => model.syncIndexes()));

    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    apiUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server?.listening) {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    }
    if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
});

test('review endpoint requires a delivered order and preserves review aggregates on edits', async () => {
    const shopkeeper = await userModel.create({
        name: 'Test Shopkeeper',
        email: 'shopkeeper@example.test',
        password: 'not-a-real-password',
    });
    const customer = await userModel.create({
        name: 'Test Customer',
        email: 'customer@example.test',
        password: 'not-a-real-password',
        emailVerified: true,
    });
    const store = await storeModel.create({
        shopkeeper: shopkeeper._id,
        storeName: 'Test Store',
        phone: '01700000000',
        address: { street: 'Test Road', city: 'Dhaka' },
        location: { type: 'Point', coordinates: [90.4125, 23.8103] },
        nidNumber: 'test-nid',
        status: 'Active',
    });
    const token = jwt.sign(
        { id: customer.id, v: customer.tokenVersion },
        process.env.JWT_SECRET,
        { expiresIn: '5m' },
    );
    const sendReview = (rating, authorization) => fetch(`${apiUrl}/api/shopkeeper/review`, {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            ...(authorization ? { authorization } : {}),
        },
        body: JSON.stringify({ storeId: store.id, rating, comment: `Rating ${rating}` }),
    });

    const unauthenticated = await sendReview(4);
    assert.equal(unauthenticated.status, 401);

    const withoutDeliveredOrder = await sendReview(4, `Bearer ${token}`);
    assert.equal(withoutDeliveredOrder.status, 403);

    await orderModel.create({
        user: customer._id,
        store: store._id,
        items: [{
            product: new mongoose.Types.ObjectId(),
            name: 'Test Product',
            unit: 'piece',
            quantity: 1,
            price: 10,
            lineTotal: 10,
        }],
        itemsTotal: 10,
        deliveryFee: 0,
        serviceFee: 0,
        totalAmount: 10,
        address: { fullName: customer.name, phone: '01700000000', street: 'Test Road', city: 'Dhaka' },
        status: 'Delivered',
        paymentMethod: 'COD',
    });

    const firstReview = await sendReview(4, `Bearer ${token}`);
    assert.equal(firstReview.status, 200);
    assert.equal((await firstReview.json()).rating, 4);

    let updatedStore = await storeModel.findById(store._id);
    assert.equal(updatedStore.ratingSum, 4);
    assert.equal(updatedStore.reviewCount, 1);
    assert.equal(updatedStore.rating, 4);

    const editedReview = await sendReview(2, `Bearer ${token}`);
    assert.equal(editedReview.status, 200);
    assert.equal((await editedReview.json()).rating, 2);

    updatedStore = await storeModel.findById(store._id);
    assert.equal(updatedStore.ratingSum, 2);
    assert.equal(updatedStore.reviewCount, 1);
    assert.equal(updatedStore.rating, 2);
    assert.equal(await reviewModel.countDocuments({ store: store._id, user: customer._id }), 1);
    assert.equal((await reviewModel.findOne({ store: store._id, user: customer._id })).comment, 'Rating 2');
});
