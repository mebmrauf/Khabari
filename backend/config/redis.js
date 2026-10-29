import { Redis } from 'ioredis';

// Redis is what lets several API servers act as one: shared rate-limit counts, the email queue and
// Socket.io rooms across servers. Without REDIS_URL (local development, tests) each falls back to
// working inside this one process, which is fine for a single server.
// Unit tests never use Redis, even when .env has a URL
const url = process.env.NODE_ENV === 'test' ? '' : process.env.REDIS_URL;
export const isRedisConfigured = () => Boolean(url);

const clients = new Map();

// Every client needs an 'error' listener or Node exits on the first failure. ioredis keeps
// reconnecting, so log once per outage instead of on every attempt.
export const watchRedis = (client, name) => {
    let down = false;
    client.on('error', (error) => {
        if (!down) console.error(`Redis (${name}) unavailable, retrying:`, error.message);
        down = true;
    });
    client.on('ready', () => {
        if (down) console.log(`Redis (${name}) reconnected`);
        down = false;
    });
    return client;
};

// One connection per purpose, created on first use
const connect = (name, options) => {
    if (!url) return null;
    if (!clients.has(name)) {
        clients.set(name, watchRedis(new Redis(url, { connectionName: `khabari-${name}`, ...options }), name));
    }
    return clients.get(name);
};

// Rate limits run on every request, so commands fail at once while Redis is down instead of
// queueing; the limiter then lets the request through rather than blocking the whole site.
export const rateLimitRedis = () => connect('ratelimit', { enableOfflineQueue: false, maxRetriesPerRequest: 1 });

// Adding a job fails at once while Redis is down, so the caller can send directly instead of waiting
export const queueProducerRedis = () => connect('queue-producer', { enableOfflineQueue: false });

// BullMQ workers need maxRetriesPerRequest: null so their blocking commands survive reconnects
export const queueWorkerRedis = () => connect('queue-worker', { maxRetriesPerRequest: null });

// Socket.io adapter: one connection publishes, a duplicate subscribes. Commands wait for Redis to
// come back rather than failing, since the adapter doesn't handle failures (and Node would exit).
// Users on the same server keep getting live updates during an outage.
export const socketRedis = () => connect('socket', { maxRetriesPerRequest: null });

export const closeRedis = () => Promise.all([...clients.values()].map(client => client.quit().catch(() => {})));
