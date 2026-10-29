import { Queue, Worker, UnrecoverableError } from 'bullmq';
import { queueProducerRedis, queueWorkerRedis } from '../config/redis.js';

// Emails go through a Redis queue so a request never waits on the email provider, failed sends are
// retried, and sending is paced to the provider's limit across all servers. Without Redis, emails
// are sent directly inside the request (see sendEmail).

const QUEUE = 'email';
let queue;

// Returns false when there is no queue, so the caller sends the email itself.
// Urgent emails (sign-in codes) go first: on a capped email plan, order updates must not use up
// the sending allowance while customers wait for a code they need before they can order.
export const enqueueEmail = async (message, { urgent = false } = {}) => {
    const connection = queueProducerRedis();
    // BullMQ waits for Redis indefinitely; while it's down (or still connecting) send directly instead
    if (connection?.status !== 'ready') return false;
    queue ??= new Queue(QUEUE, {
        connection,
        defaultJobOptions: {
            // 6 tries over about 5 minutes, well inside the 15-minute life of a verification code
            attempts: 6,
            backoff: { type: 'exponential', delay: 10_000 },
            removeOnComplete: 1000,
            removeOnFail: 5000,
        },
    });
    await queue.add('send', message, { priority: urgent ? 1 : 10 });
    return true;
};

// Delivers queued emails with `deliver(message)`, which throws on failure. Runs inside the API by
// default; set RUN_WORKERS=false on API servers and run `npm run worker` to scale sending separately.
export const startEmailWorker = (deliver) => {
    const connection = queueWorkerRedis();
    if (!connection) return null;
    const worker = new Worker(QUEUE, async (job) => {
        try {
            await deliver(job.data);
        } catch (error) {
            // A bad address or unverified domain won't succeed on a retry
            throw error.permanent ? new UnrecoverableError(error.message) : error;
        }
    }, {
        connection,
        concurrency: 5,
        // Shared through Redis, so all workers together stay under the provider's sending limit
        limiter: { max: Number(process.env.EMAIL_RATE_PER_SECOND) || 2, duration: 1000 },
    });
    worker.on('failed', (job, error) => {
        console.error(`Email to ${job?.data?.to} failed (attempt ${job?.attemptsMade}):`, error.message);
    });
    // Required, or an error event exits Node. Lost connections are already logged by watchRedis.
    worker.on('error', (error) => {
        if (!/ECONNREFUSED|ETIMEDOUT|ECONNRESET|Connection is closed/.test(error.message)) console.error('Email worker error:', error.message);
    });
    return worker;
};
