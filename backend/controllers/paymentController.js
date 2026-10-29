import mongoose from "mongoose";
import orderModel from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { orderRef } from "../utils/mailer.js";
import { round2, addNote, notifyShopOfNewOrder, notifyCustomer } from "../utils/orders.js";

// SSLCommerz hosted checkout: we create a session, the customer pays on SSLCommerz's page,
// then SSLCommerz posts back to /success|/fail|/cancel (browser) and /ipn (server to server).
// Every payment is confirmed with the validation API before an order is marked paid.

const isLive = () => process.env.SSLCOMMERZ_IS_LIVE === 'true';
const gatewayBase = () => isLive() ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
const credentials = () => ({ store_id: process.env.SSLCOMMERZ_STORE_ID, store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD });
export const isPaymentConfigured = () => Boolean(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);

const backendUrl = (path) => `${(process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5005}`).replace(/\/$/, '')}${path}`;
const frontendUrl = (path) => `${(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '')}${path}`;

// Each gateway in the session has its own link; falls back to the full page if the store doesn't offer that wallet
export const paymentPageUrl = (session, wallet) => {
    const walletUrl = wallet && session.desc?.find(d => d.gw === wallet)?.redirectGatewayURL;
    return walletUrl?.startsWith(`${gatewayBase()}/`) ? walletUrl : session.GatewayPageURL;
};

// Starts an online payment for one of the user's orders; returns the SSLCommerz page to redirect to
const initPayment = asyncHandler(async (req, res) => {
    if (!isPaymentConfigured()) throw new HttpError(503, "Online payment is not available right now. Please choose cash on delivery.");

    const order = await orderModel.findOne({ _id: req.body.orderId, user: req.user._id });
    if (!order) throw new HttpError(404, "Order not found");
    if (order.paymentMethod !== 'Online') throw new HttpError(400, "This order is cash on delivery");
    if (!['Pending', 'Failed'].includes(order.paymentStatus)) throw new HttpError(400, `This order is already ${order.paymentStatus.toLowerCase()}`);
    if (order.status !== 'Pending') throw new HttpError(400, `This order is ${order.status.toLowerCase()}`);

    const user = await userModel.findById(req.user._id).select('name email');
    const tranId = `${order._id}_${Date.now()}`;

    const params = new URLSearchParams({
        ...credentials(),
        total_amount: order.totalAmount.toFixed(2),
        currency: 'BDT',
        tran_id: tranId,
        success_url: backendUrl('/api/payment/success'),
        fail_url: backendUrl('/api/payment/fail'),
        cancel_url: backendUrl('/api/payment/cancel'),
        ipn_url: backendUrl('/api/payment/ipn'),
        shipping_method: 'Courier',
        num_of_item: String(order.items.length),
        product_name: order.items.map(i => i.name).join(', ').slice(0, 250),
        product_category: 'Groceries',
        product_profile: 'general',
        cus_name: order.address.fullName,
        cus_email: user.email,
        cus_add1: order.address.street,
        cus_city: order.address.city,
        cus_postcode: '1000',
        cus_country: 'Bangladesh',
        cus_phone: order.address.phone,
        ship_name: order.address.fullName,
        ship_add1: order.address.street,
        ship_city: order.address.city,
        ship_postcode: '1000',
        ship_country: 'Bangladesh',
        value_a: order._id.toString(),
    });

    let session;
    try {
        const response = await fetch(`${gatewayBase()}/gwprocess/v4/api.php`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params,
            signal: AbortSignal.timeout(20000),
        });
        session = await response.json();
    } catch (error) {
        console.error('SSLCommerz init failed:', error.message);
        throw new HttpError(502, "Couldn't reach the payment gateway. Please try again.");
    }
    if (session.status !== 'SUCCESS' || !session.GatewayPageURL) {
        console.error('SSLCommerz init rejected:', session.failedreason || session);
        throw new HttpError(502, "The payment gateway couldn't start the payment. Please try again.");
    }

    order.transactionId = tranId;
    order.paymentStatus = 'Pending';
    await order.save();
    res.json({ success: true, url: paymentPageUrl(session, req.body.wallet) });
});

// Confirms a payment with SSLCommerz; returns the validation response or null
const validatePayment = async (valId) => {
    if (!valId) return null;
    const query = new URLSearchParams({ val_id: valId, ...credentials(), v: '1', format: 'json' });
    try {
        const response = await fetch(`${gatewayBase()}/validator/api/validationserverAPI.php?${query}`, { signal: AbortSignal.timeout(20000) });
        return await response.json();
    } catch (error) {
        console.error('SSLCommerz validation failed:', error.message);
        return null;
    }
};

// tran_id is `${orderId}_${timestamp}`. A customer can start several checkout sessions for one order,
// so the order is found by its id, not by the latest tran_id: a payment to an older session still counts.
export const orderIdFromTran = (tranId) => {
    const id = String(tranId || '').split('_')[0];
    return mongoose.isValidObjectId(id) ? id : null;
};

const PAID_STATUSES = ['Paid', 'Refund Due', 'Refund Processing', 'Refunded'];

// Applies a validated payment to its order. Safe to call more than once (success page + IPN).
const settlePayment = async (req, valId, tranId, retries = 2) => {
    const orderId = orderIdFromTran(tranId);
    const order = orderId && await orderModel.findById(orderId);
    if (!order) return null;
    const alreadyPaid = PAID_STATUSES.includes(order.paymentStatus);
    if (alreadyPaid && (order.transactionId === tranId || order.duplicateTranIds.includes(tranId))) return order;

    const validation = await validatePayment(valId);
    const paidAmount = Number(validation?.currency_amount ?? validation?.amount);
    const valid = validation
        && ['VALID', 'VALIDATED'].includes(validation.status)
        && validation.tran_id === tranId
        && validation.currency_type === 'BDT'
        && paidAmount + 0.01 >= order.totalAmount;
    if (!valid) {
        console.error(`Payment for order ${order._id} did not validate:`, validation?.status);
        return order;
    }

    let notifyShop = false;
    if (alreadyPaid) {
        // A second checkout session for this order was paid too: that money goes back to the customer.
        // shortcut: refunded against the first payment's bank_tran_id (same amount and customer); refund by hand if that fails
        order.duplicateTranIds.push(tranId);
        order.refundDue = round2(order.refundDue + paidAmount);
        order.refundRemarks = addNote(order.refundRemarks, `Duplicate payment ${validation.bank_tran_id || tranId}`);
        if (['Refunded', 'Refund Processing'].includes(order.paymentStatus)) order.paymentStatus = 'Refund Due';
    } else {
        order.transactionId = tranId;
        order.paidAt = new Date();
        order.bankTranId = validation.bank_tran_id || '';
        order.valId = valId || '';
        if (order.status === 'Pending') {
            order.paymentStatus = 'Paid';
            notifyShop = true;
        } else {
            // The order was cancelled while the customer was paying
            order.paymentStatus = 'Refund Due';
            order.refundDue = round2(order.refundDue + order.totalAmount);
        }
    }

    try {
        await order.save();
    } catch (error) {
        // The success page and the IPN arrived together: re-read and apply this payment to the fresh order
        if (error.name === 'VersionError' && retries > 0) return settlePayment(req, valId, tranId, retries - 1);
        throw error;
    }
    if (notifyShop) {
        await notifyShopOfNewOrder(req, order);
        await notifyCustomer(req, order, `Payment received for order ${orderRef(order)}. The shop has your order.`);
    }
    return order;
};

// The fail/cancel callbacks and a non-VALID IPN aren't signed, so anyone who knows a tran_id could post
// them. Ask SSLCommerz what really happened before marking anything failed; if it can't be asked, leave
// the order alone (the unpaid-order expiry job tidies it up).
export const gatewaySaysFailed = (query) => {
    const statuses = (query?.element || []).map(e => e.status);
    return query?.APIConnect === 'DONE' && statuses.length > 0
        && !statuses.some(s => ['VALID', 'VALIDATED'].includes(s))
        && statuses.some(s => ['FAILED', 'CANCELLED', 'EXPIRED', 'UNATTEMPTED'].includes(s));
};

const queryTransaction = async (tranId) => {
    const query = new URLSearchParams({ tran_id: tranId, ...credentials(), format: 'json' });
    try {
        const response = await fetch(`${gatewayBase()}/validator/api/merchantTransIDvalidationAPI.php?${query}`, { signal: AbortSignal.timeout(20000) });
        return await response.json();
    } catch (error) {
        console.error('SSLCommerz transaction query failed:', error.message);
        return null;
    }
};

// Status of a refund SSLCommerz accepted: "refunded", "processing", "cancelled" or "failed"; null if unreachable
export const queryRefund = async (refundRefId) => {
    const query = new URLSearchParams({ refund_ref_id: refundRefId, ...credentials(), format: 'json' });
    try {
        const response = await fetch(`${gatewayBase()}/validator/api/merchantTransIDvalidationAPI.php?${query}`, { signal: AbortSignal.timeout(20000) });
        const result = await response.json();
        return result.APIConnect === 'DONE' ? result.status : null;
    } catch (error) {
        console.error('SSLCommerz refund query failed:', error.message);
        return null;
    }
};

const markUnpaid = async (tranId) => {
    if (!tranId || !gatewaySaysFailed(await queryTransaction(tranId))) return;
    await orderModel.updateOne({ transactionId: tranId, paymentStatus: 'Pending' }, { paymentStatus: 'Failed' });
};

// Browser returns from SSLCommerz here; we update the order and send the customer back to the site
const paymentSuccess = asyncHandler(async (req, res) => {
    const order = await settlePayment(req, req.body.val_id, req.body.tran_id);
    const paid = order && ['Paid', 'Refund Due'].includes(order.paymentStatus);
    res.redirect(303, frontendUrl(`/orders?payment=${paid ? 'success' : 'failed'}`));
});

const paymentFail = asyncHandler(async (req, res) => {
    await markUnpaid(req.body.tran_id);
    res.redirect(303, frontendUrl('/orders?payment=failed'));
});

const paymentCancel = asyncHandler(async (req, res) => {
    await markUnpaid(req.body.tran_id);
    res.redirect(303, frontendUrl('/orders?payment=cancelled'));
});

// Server-to-server notification, so payments are recorded even if the customer closes the browser
const paymentIpn = asyncHandler(async (req, res) => {
    const { status, val_id: valId, tran_id: tranId } = req.body;
    if (['VALID', 'VALIDATED'].includes(status)) await settlePayment(req, valId, tranId);
    else if (['FAILED', 'CANCELLED', 'EXPIRED'].includes(status)) await markUnpaid(tranId);
    res.json({ received: true });
});

// Initiates an automated refund via the SSLCommerz Refund API
// SSLCommerz answers APIConnect DONE / INVALID_REQUEST / FAILED / INACTIVE; only DONE with a success or
// processing status means the refund was taken. Anything else, including a missing status, is a failure.
export const isRefundAccepted = (result) => result?.APIConnect === 'DONE' && ['success', 'processing'].includes(result?.status);

const initiateRefund = async ({ bankTranId, amount, remarks, refundTransId }) => {
    if (!isPaymentConfigured()) {
        throw new HttpError(503, "Payment gateway is not configured for automatic refunds.");
    }
    const query = new URLSearchParams({
        ...credentials(),
        bank_tran_id: bankTranId,
        refund_amount: Number(amount).toFixed(2),
        refund_remarks: (remarks || "Order refund").slice(0, 250),
        refund_trans_id: refundTransId,
        format: 'json',
    });

    try {
        const response = await fetch(`${gatewayBase()}/validator/api/merchantTransIDvalidationAPI.php?${query}`, {
            method: 'GET',
            signal: AbortSignal.timeout(20000),
        });
        return await response.json();
    } catch (error) {
        console.error("SSLCommerz refund API error:", error.message);
        throw new HttpError(502, `Payment gateway refund request failed: ${error.message}`);
    }
};

export { initPayment, paymentSuccess, paymentFail, paymentCancel, paymentIpn, initiateRefund };
