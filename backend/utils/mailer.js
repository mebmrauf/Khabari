import { translateText } from "../../shared/messages.mjs";
// Sends email through Resend's HTTPS API (port 443), so it works on hosts that block SMTP ports.

const RESEND_URL = 'https://api.resend.com/emails';

// RESEND_API_KEY is preferred; EMAIL_PASS is accepted when it holds a Resend key (re_...)
const getApiKey = () => process.env.RESEND_API_KEY
    || (process.env.EMAIL_PASS?.startsWith('re_') ? process.env.EMAIL_PASS : '');

export const isEmailConfigured = () => Boolean(getApiKey() && process.env.EMAIL_FROM);

const escapeHtml = (value) => String(value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Simple branded layout; `lines` are plain text paragraphs, `highlight` is shown large (e.g. a code)
const renderEmail = ({ heading, lines = [], highlight, action, lang = "en" }) => `
<div lang="${lang}" style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937">
  <div style="font-size:22px;font-weight:800;margin-bottom:16px">Kha<span style="color:#ea580c">bari</span></div>
  <h2 style="font-size:18px;margin:0 0 12px">${escapeHtml(heading)}</h2>
  ${lines.map(line => `<p style="font-size:14px;line-height:1.6;margin:0 0 10px">${escapeHtml(line)}</p>`).join('')}
  ${highlight ? `<div style="font-size:32px;letter-spacing:8px;font-weight:700;background:#fff7ed;border-radius:12px;padding:16px;text-align:center;margin:16px 0">${escapeHtml(highlight)}</div>` : ''}
  ${action ? `<p style="margin:20px 0"><a href="${escapeHtml(action.url)}" style="background:#ea580c;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">${escapeHtml(action.label)}</a></p>` : ''}
  <p style="font-size:12px;color:#9ca3af;margin-top:24px">${escapeHtml(translateText("You received this email because of your Khabari account.", lang))}</p>
</div>`;

/**
 * Sends an email. Never throws: failures are logged so a mail outage doesn't break the request.
 * Returns true when the provider accepted the message.
 */
export const sendEmail = async ({ to, subject, heading, lines, highlight, action, lang = 'en' }) => {
    subject = translateText(subject, lang);
    heading = heading ? translateText(heading, lang) : heading;
    lines = lines?.map(line => translateText(line, lang));
    action = action ? { ...action, label: translateText(action.label, lang) } : action;
    if (!isEmailConfigured()) {
        // Development fallback so codes can still be used without an email provider
        if (process.env.NODE_ENV !== 'production') {
            console.log(`[email not configured] To: ${to} | ${subject} | ${highlight ?? ''} ${(lines || []).join(' ')}`);
        } else {
            console.error('Email is not configured: set RESEND_API_KEY and EMAIL_FROM');
        }
        return false;
    }

    try {
        const response = await fetch(RESEND_URL, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${getApiKey()}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM,
                to: [to],
                subject,
                html: renderEmail({ heading: heading || subject, lines, highlight, action, lang }),
                text: [heading || subject, ...(lines || []), highlight, action?.url].filter(Boolean).join('\n\n'),
            }),
            signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) {
            console.error(`Email to ${to} failed: ${response.status} ${await response.text()}`);
            return false;
        }
        return true;
    } catch (error) {
        console.error(`Email to ${to} failed:`, error.message);
        return false;
    }
};

const frontendUrl = (path = '') => `${(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '')}${path}`;

// --- Templates ---

export const emails = {
    verificationCode: (user, code) => sendEmail({
        to: user.email,
        lang: user.preferredLanguage,
        subject: `${code} is your Khabari verification code`,
        heading: 'Verify your email',
        lines: [`Hi ${user.name}, use this code to verify your email address. It expires in 15 minutes.`],
        highlight: code,
    }),
    passwordResetCode: (user, code) => sendEmail({
        to: user.email,
        lang: user.preferredLanguage,
        subject: `${code} is your Khabari password reset code`,
        heading: 'Reset your password',
        lines: [`Hi ${user.name}, use this code to reset your password. It expires in 15 minutes.`, "If you didn't ask for this, you can ignore this email."],
        highlight: code,
    }),
    shopApplicationDecision: (user, store, approved) => sendEmail({
        to: user.email,
        lang: user.preferredLanguage,
        subject: approved ? `${store.storeName} is now live on Khabari` : `Update on your Khabari shop application`,
        heading: approved ? 'Your shop is approved' : 'Your shop application was not approved',
        lines: approved
            ? [`Hi ${user.name}, ${store.storeName} can now receive orders.`, 'Add the products you sell and your prices from your shop dashboard.']
            : [`Hi ${user.name}, we couldn't approve ${store.storeName}.`, store.rejectReason ? `Reason: ${store.rejectReason}` : '', 'You can update your details and apply again.'].filter(Boolean),
        action: { label: approved ? 'Open shop dashboard' : 'Update application', url: frontendUrl(approved ? '/shopkeeper' : '/partner') },
    }),
    riderInvite: (user, store) => sendEmail({
        to: user.email,
        lang: user.preferredLanguage,
        subject: `${store.storeName} invited you to deliver on Khabari`,
        heading: 'Delivery invitation',
        lines: [`Hi ${user.name}, ${store.storeName} has invited you to deliver their orders.`, 'Accept the invitation from your profile page.'],
        action: { label: 'View invitation', url: frontendUrl('/profile') },
    }),
    newOrderForShop: (shopkeeper, store, order) => sendEmail({
        to: shopkeeper.email,
        lang: shopkeeper.preferredLanguage,
        subject: `New order ${orderRef(order)} for ${store.storeName}`,
        heading: 'You have a new order',
        lines: [`${order.items.length} item(s), total ৳${order.totalAmount} (${order.paymentMethod === 'COD' ? 'cash on delivery' : 'paid online'}).`, 'Please accept or reject it from your dashboard.'],
        action: { label: 'Open orders', url: frontendUrl('/shopkeeper') },
    }),
    orderUpdate: (user, order, message) => sendEmail({
        to: user.email,
        lang: user.preferredLanguage,
        subject: `Order ${orderRef(order)}: ${order.status}`,
        heading: `Your order is ${order.status.toLowerCase()}`,
        lines: [message],
        action: { label: 'View order', url: frontendUrl('/orders') },
    }),
};

export const orderRef = (order) => `#${order._id.toString().slice(-8).toUpperCase()}`;
