import orderModel from '../models/orderModel.js';
import { pushStatus, releaseOrderFunds, returnPoints } from './orders.js';

// An online order the customer never paid for would stay Pending forever, holding their reward
// points. Unpaid online orders are cancelled after this long; a payment that still arrives later is
// recorded as a refund owed (see settlePayment).
export const UNPAID_ORDER_MINUTES = 30;
const BATCH = 200;

export const expireUnpaidOrders = async () => {
    const cutoff = new Date(Date.now() - UNPAID_ORDER_MINUTES * 60 * 1000);
    const orders = await orderModel.find({
        paymentMethod: 'Online',
        status: 'Pending',
        paymentStatus: { $in: ['Pending', 'Failed'] },
        createdAt: { $lt: cutoff },
    }).limit(BATCH);

    let expired = 0;
    for (const order of orders) {
        const points = releaseOrderFunds(order);
        pushStatus(order, 'Cancelled', 'Payment was not completed');
        try {
            // Optimistic concurrency: if a payment or the customer changed the order meanwhile, skip it
            await order.save();
        } catch (error) {
            if (error.name === 'VersionError') continue;
            throw error;
        }
        await returnPoints(order.user, points);
        expired++;
    }
    return expired;
};

// Every API server (or worker) may run this: each order is cancelled by one conditional save only
export const startOrderExpiry = (everyMs = 5 * 60 * 1000) => {
    const run = () => expireUnpaidOrders()
        .then(count => { if (count) console.log(`Cancelled ${count} unpaid online order(s)`); })
        .catch(error => console.error('Expiring unpaid orders failed:', error.message));
    const timer = setInterval(run, everyMs);
    timer.unref();
    return timer;
};
