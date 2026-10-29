import http from 'http';
import app from './app.js';
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import setupSocket from './socket.js';
import { startEmailWorker } from './utils/emailQueue.js';
import { startOrderExpiry } from './utils/orderExpiry.js';
import { startRefundCheck } from './utils/refundCheck.js';
import { deliverEmail } from './utils/mailer.js';
import { isRedisConfigured, closeRedis } from './config/redis.js';

const port = process.env.PORT || 5005;

const REQUIRED_ENV = ['MONGODB_URI', 'JWT_SECRET'];

const start = async () => {
    const missing = REQUIRED_ENV.filter(name => !process.env[name]);
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(', ')}. See backend/.env.example.`);
        process.exit(1);
    }
    if (!process.env.GROQ_API_KEY) console.warn("GROQ_API_KEY is not set: AI meal planning will be unavailable.");
    if (!isRedisConfigured()) console.warn("REDIS_URL is not set: rate limits, emails and live updates work on this server only. Fine for one server.");

    connectCloudinary();
    await connectDB();

    const server = http.createServer(app);
    app.set('io', setupSocket(server));

    // RUN_WORKERS=false when background work runs in a separate `npm run worker` process
    const runWorkers = process.env.RUN_WORKERS !== 'false';
    const worker = runWorkers ? startEmailWorker(deliverEmail) : null;
    if (runWorkers) {
        startOrderExpiry();
        startRefundCheck();
    }

    server.listen(port, () => console.log(`Server started on port ${port}`));

    // On deploy, let the worker finish the email it's sending; anything unfinished is retried later
    process.once('SIGTERM', async () => {
        server.close();
        await worker?.close();
        await closeRedis();
        process.exit(0);
    });
};

start().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
});
