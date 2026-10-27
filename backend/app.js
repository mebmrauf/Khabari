import 'dotenv/config';
import language from './middleware/language.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { corsOrigins } from "./config/cors.js";
import { globalLimiter } from "./middleware/rateLimits.js";
import errorHandler, { notFound } from "./middleware/errorHandler.js";
import userRouter from "./routes/userRoute.js";
import recipeRouter from "./routes/recipeRoute.js";
import plannerRouter from "./routes/plannerRoute.js";
import cartRouter from "./routes/cartRoute.js";
import shopkeeperRouter from "./routes/shopkeeperRoute.js";
import aiRouter from "./routes/aiRoute.js";
import orderRouter from "./routes/orderRoute.js";
import adminRouter from "./routes/adminRoute.js";
import bountyRouter from "./routes/bountyRoute.js";
import productRouter from "./routes/productRoute.js";
import categoryRouter from "./routes/categoryRoute.js";
import contactRouter from "./routes/contactRoute.js";
import storeRouter from "./routes/storeRoute.js";
import riderRouter from "./routes/riderRoute.js";
import paymentRouter from "./routes/paymentRoute.js";
import messRouter from "./routes/messRoute.js";

const app = express();

// Behind a reverse proxy (nginx, Render, Railway...) set TRUST_PROXY=1 so rate limits see real client IPs
if (process.env.TRUST_PROXY) {
    const value = process.env.TRUST_PROXY;
    app.set('trust proxy', /^\d+$/.test(value) ? Number(value) : value === 'true');
}

// Middleware
app.use(helmet());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(language);
app.use(globalLimiter);
app.use(express.json({ limit: '1mb' }));

// Api end points
app.use('/api/user', userRouter);
app.use('/api/recipe', recipeRouter);
app.use('/api/planner', plannerRouter);
app.use('/api/cart', cartRouter);
app.use('/api/shopkeeper', shopkeeperRouter);
app.use('/api/ai', aiRouter);
app.use('/api/order', orderRouter);
app.use('/api/admin', adminRouter);
app.use('/api/bounty', bountyRouter);
app.use('/api/product', productRouter);
app.use('/api/category', categoryRouter);
app.use('/api/contact', contactRouter);
app.use('/api/stores', storeRouter);
app.use('/api/rider', riderRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/mess', messRouter);

app.get('/', (req, res) => {
    res.send("API Working")
})

// Error Handling Middleware
app.use(notFound);
app.use(errorHandler);

export default app;
