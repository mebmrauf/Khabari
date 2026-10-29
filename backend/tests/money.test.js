import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import orderModel from '../models/orderModel.js';
import errorHandler from '../middleware/errorHandler.js';
import { releaseOrderFunds, recalculateTotals } from '../utils/orders.js';
import { isRefundAccepted, orderIdFromTran } from '../controllers/paymentController.js';

// Money rules that don't need a database: in-memory order documents only.

const makeOrder = (overrides = {}) => new orderModel({
    user: new mongoose.Types.ObjectId(),
    store: new mongoose.Types.ObjectId(),
    items: [
        { product: new mongoose.Types.ObjectId(), name: 'Rice', unit: 'kg', quantity: 5, price: 160, lineTotal: 800 },
        { product: new mongoose.Types.ObjectId(), name: 'Fish', unit: 'kg', quantity: 1, price: 200, lineTotal: 200 },
    ],
    itemsTotal: 1000,
    deliveryFee: 30,
    serviceFee: 20,
    totalAmount: 1050,
    address: { fullName: 'A', phone: '01700000000', street: 'Road 1', city: 'Dhaka' },
    paymentMethod: 'Online',
    paymentStatus: 'Paid',
    ...overrides,
});

describe('releaseOrderFunds', () => {
    it('returns points only once, however often it runs', () => {
        const order = makeOrder({ pointsUsed: 40, pointsDiscount: 40, totalAmount: 1010 });
        expect(releaseOrderFunds(order)).toBe(40);
        expect(releaseOrderFunds(order)).toBe(0);
        expect(order.pointsUsed).toBe(40); // kept for the order history
    });

    it('keeps a partial refund that is still owed when the order is later cancelled', () => {
        const order = makeOrder();
        order.items[1].unavailable = true;
        recalculateTotals(order);
        expect(order.totalAmount).toBe(850);
        expect(order.refundDue).toBe(200);

        releaseOrderFunds(order);
        expect(order.paymentStatus).toBe('Refund Due');
        expect(order.refundDue).toBe(1050);
    });

    it('returns nothing for an order closed before pointsReturned existed', () => {
        const order = makeOrder({ status: 'Cancelled', pointsUsed: 40, pointsDiscount: 40 });
        expect(order.pointsReturned).toBe(false);
        expect(releaseOrderFunds(order)).toBe(0);
    });

    it('marks an unpaid online order as failed', () => {
        const order = makeOrder({ paymentStatus: 'Pending' });
        releaseOrderFunds(order);
        expect(order.paymentStatus).toBe('Failed');
        expect(order.refundDue).toBe(0);
    });
});

describe('recalculateTotals', () => {
    it('returns excess points instead of crediting them before the order is saved', () => {
        const order = makeOrder({ pointsUsed: 200, pointsDiscount: 200, totalAmount: 850 });
        order.items[0].unavailable = true;
        const freed = recalculateTotals(order);
        expect(order.pointsUsed + freed).toBe(200);
        expect(order.pointsDiscount).toBeLessThanOrEqual(200 * 0.2 + 0.01);
    });
});

describe('SSLCommerz refund response', () => {
    it.each([
        [{ APIConnect: 'DONE', status: 'success' }, true],
        [{ APIConnect: 'DONE', status: 'processing' }, true],
        [{ APIConnect: 'DONE', status: 'failed' }, false],
        [{ APIConnect: 'DONE' }, false],
        [{ APIConnect: 'INVALID_REQUEST' }, false],
        [{ APIConnect: 'INACTIVE' }, false],
        [{ APIConnect: 'FAILED', status: 'success' }, false],
        [undefined, false],
    ])('%j accepted: %s', (result, expected) => {
        expect(isRefundAccepted(result)).toBe(expected);
    });
});

describe('payment tran_id', () => {
    it('finds the order from any of its checkout sessions', () => {
        const id = new mongoose.Types.ObjectId().toString();
        expect(orderIdFromTran(`${id}_1793246000000`)).toBe(id);
        expect(orderIdFromTran(`${id}_1793246999999`)).toBe(id);
    });

    it('ignores tran_ids that are not ours', () => {
        expect(orderIdFromTran('nonsense')).toBeNull();
        expect(orderIdFromTran(undefined)).toBeNull();
        expect(orderIdFromTran({ $ne: null })).toBeNull();
    });
});

describe('concurrent order updates', () => {
    it('orders use optimistic concurrency', () => {
        expect(orderModel.schema.options.optimisticConcurrency).toBe(true);
    });

    it('answers a lost race with 409', () => {
        const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
        errorHandler(new mongoose.Error.VersionError(makeOrder(), 0, []), {}, res, () => {});
        expect(res.status).toHaveBeenCalledWith(409);
    });
});

describe('placing an order', () => {
    it('needs a verified email', async () => {
        const { default: orderRouter } = await import('../routes/orderRoute.js');
        const { requireVerified } = await import('../middleware/auth.js');
        const place = orderRouter.stack.find(layer => layer.route?.path === '/place');
        expect(place.route.stack.map(s => s.handle)).toContain(requireVerified);
    });
});

describe('refund notes', () => {
    it('keep earlier notes', async () => {
        const { addNote } = await import('../utils/orders.js');
        expect(addNote('', 'Duplicate payment B2')).toBe('Duplicate payment B2');
        expect(addNote('Duplicate payment B2', 'Automated SSLCommerz refund of ৳245')).toBe('Duplicate payment B2; Automated SSLCommerz refund of ৳245');
    });
});

describe('payment fail/cancel callbacks', () => {
    it('only count as failed when SSLCommerz says so', async () => {
        const { gatewaySaysFailed } = await import('../controllers/paymentController.js');
        expect(gatewaySaysFailed({ APIConnect: 'DONE', element: [{ status: 'FAILED' }] })).toBe(true);
        expect(gatewaySaysFailed({ APIConnect: 'DONE', element: [{ status: 'CANCELLED' }] })).toBe(true);
        expect(gatewaySaysFailed({ APIConnect: 'DONE', element: [{ status: 'FAILED' }, { status: 'VALIDATED' }] })).toBe(false);
        expect(gatewaySaysFailed({ APIConnect: 'DONE', element: [{ status: 'INVALID' }] })).toBe(false); // made-up tran_id
        expect(gatewaySaysFailed({ APIConnect: 'INVALID_REQUEST' })).toBe(false);
        expect(gatewaySaysFailed(null)).toBe(false); // gateway unreachable
    });
});

describe('bKash/Nagad payment link', () => {
    it('opens the wallet directly, else the full gateway page', async () => {
        const { paymentPageUrl } = await import('../controllers/paymentController.js');
        const gw = 'https://sandbox.sslcommerz.com';
        const session = { GatewayPageURL: `${gw}/all`, desc: [{ gw: 'bkash', redirectGatewayURL: `${gw}/bkash` }, { gw: 'nagad', redirectGatewayURL: 'https://evil.example/nagad' }] };
        expect(paymentPageUrl(session, 'bkash')).toBe(`${gw}/bkash`);
        expect(paymentPageUrl(session, undefined)).toBe(`${gw}/all`);
        expect(paymentPageUrl(session, 'nagad')).toBe(`${gw}/all`); // not on the gateway's host
        expect(paymentPageUrl({ GatewayPageURL: `${gw}/all` }, 'bkash')).toBe(`${gw}/all`);
    });
});

describe('refund status from SSLCommerz', () => {
    it('maps the bank outcome', async () => {
        const { refundOutcome } = await import('../utils/refundCheck.js');
        expect(refundOutcome('refunded')).toBe('done');
        expect(refundOutcome('processing')).toBe(null);
        expect(refundOutcome('cancelled')).toBe('undo');
        expect(refundOutcome(null)).toBe(null);
    });
});
