import 'dotenv/config';
import { startEmailWorker } from './utils/emailQueue.js';
import { deliverEmail } from './utils/mailer.js';
import { closeRedis } from './config/redis.js';
import connectDB from './config/mongodb.js';
import { startOrderExpiry } from './utils/orderExpiry.js';

// Runs background work on its own (queued emails, expiring unpaid orders), so it can be scaled
// apart from the API.
// Run with `npm run worker` and set RUN_WORKERS=false on the API servers.
const worker = startEmailWorker(deliverEmail);
if (!worker) {
    console.error("REDIS_URL is not set: there is no queue to work on. See backend/.env.example.");
    process.exit(1);
}
await connectDB();
startOrderExpiry();
console.log('Worker started: emails and unpaid-order expiry');

for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => {
        await worker.close();
        await closeRedis();
        process.exit(0);
    });
}
