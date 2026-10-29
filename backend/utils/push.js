import webpush from 'web-push';
import pushSubscriptionModel from '../models/pushSubscriptionModel.js';
import { translateText } from '../../shared/messages.mjs';

// Phone/desktop notifications while the app is closed (Web Push, free; keys from `npm run push:keys`).
// Without VAPID keys nothing is sent and the app only shows notifications while it's open.
export const isPushConfigured = () => Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

// The endpoint is a URL this server posts to, so only browser push services are accepted
const PUSH_HOSTS = ['fcm.googleapis.com', '.push.services.mozilla.com', '.notify.windows.com', '.push.apple.com'];
export const isPushEndpoint = (endpoint) => {
    try {
        const { protocol, hostname } = new URL(endpoint);
        return protocol === 'https:' && PUSH_HOSTS.some(host => host.startsWith('.') ? hostname.endsWith(host) : hostname === host);
    } catch {
        return false;
    }
};

// Each user's newest devices; older ones stop getting pushes once more are added
export const MAX_DEVICES = 5;

let configured = false;
// Sends to every device of the user. Never throws: the in-app notification is already saved.
// shortcut: sent from the API process without a queue; move to a BullMQ queue (like emails) if push volume slows requests
export const sendPush = async (userId, message, url = '/') => {
    if (!isPushConfigured()) return;
    if (!configured) {
        webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:support@khabari.app', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
        configured = true;
    }
    try {
        const devices = await pushSubscriptionModel.find({ user: userId }).sort({ updatedAt: -1 }).limit(MAX_DEVICES).lean();
        await Promise.all(devices.map(async ({ _id, endpoint, keys, lang }) => {
            const payload = JSON.stringify({ body: translateText(message, lang), url });
            try {
                // A day is enough: an order update older than that is no longer news
                await webpush.sendNotification({ endpoint, keys }, payload, { TTL: 24 * 60 * 60, timeout: 10000 });
            } catch (error) {
                // 404/410: the user turned notifications off or uninstalled the browser
                if ([404, 410].includes(error.statusCode)) await pushSubscriptionModel.deleteOne({ _id });
                else console.error('Push failed:', error.statusCode || error.message);
            }
        }));
    } catch (error) {
        console.error('Push failed:', error.message);
    }
};
