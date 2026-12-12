import orderModel from '../models/orderModel.js';
import { queryRefund } from '../controllers/paymentController.js';
import { addNote, notifyCustomer } from './orders.js';
import { orderRef } from './mailer.js';

// SSLCommerz accepts a refund first and the bank completes it later. This asks SSLCommerz about each
// accepted refund until it's settled: completed refunds finish the order ("Refunded"); cancelled or
// failed ones go back to "Refund Due" so the admin can send them again.
const BATCH = 100;

// What to do with one refund given SSLCommerz's answer; null means ask again later
export const refundOutcome = (status) => (status === 'refunded' ? 'done' : ['cancelled', 'failed'].includes(status) ? 'undo' : null);

export const checkRefunds = async (query = queryRefund) => {
    const orders = await orderModel.find({ 'refundChecks.0': { $exists: true } }).select('refundChecks paymentStatus refundRemarks user').limit(BATCH).lean();
    let settled = 0;
    for (const order of orders) {
        for (const check of order.refundChecks) {
            const outcome = refundOutcome(await query(check.ref));
            if (!outcome) continue;
            // Conditional on the check still being there, so two servers running this can't apply it twice
            const update = outcome === 'done'
                ? { $pull: { refundChecks: { ref: check.ref } }, $inc: { __v: 1 } }
                : {
                    $pull: { refundChecks: { ref: check.ref } },
                    $inc: { refundDue: check.amount, __v: 1 },
                    $set: { refundRemarks: addNote(order.refundRemarks, `Refund ${check.ref} of ৳${check.amount} was cancelled by the bank; send it again`) },
                };
            const result = await orderModel.updateOne({ _id: order._id, 'refundChecks.ref': check.ref }, update);
            if (!result.modifiedCount) continue;
            settled++;
            if (outcome === 'undo') {
                await orderModel.updateOne({ _id: order._id, paymentStatus: 'Refund Processing' }, { $set: { paymentStatus: 'Refund Due' } });
            } else {
                const finished = await orderModel.findOneAndUpdate(
                    { _id: order._id, paymentStatus: 'Refund Processing', refundChecks: { $size: 0 } },
                    { $set: { paymentStatus: 'Refunded' } }, { returnDocument: 'after' });
                if (finished) await notifyCustomer({ app: { get: () => null } }, finished, `Your refund for order ${orderRef(finished)} is complete.`, { email: true });
            }
        }
    }
    return settled;
};

// Every 30 minutes, in the API or `npm run worker` (safe on several servers: updates are conditional)
export const startRefundCheck = (everyMs = 30 * 60 * 1000) => {
    const run = () => checkRefunds()
        .then(count => { if (count) console.log(`Settled ${count} refund(s)`); })
        .catch(error => console.error('Checking refunds failed:', error.message));
    const timer = setInterval(run, everyMs);
    timer.unref();
    return timer;
};
