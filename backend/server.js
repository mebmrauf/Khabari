import http from 'http';
import app from './app.js';
import connectDB from "./config/mongodb.js";
import connectCloudinary from "./config/cloudinary.js";
import setupSocket from './socket.js';

const port = process.env.PORT || 5005;

const REQUIRED_ENV = ['MONGODB_URI', 'JWT_SECRET'];

const start = async () => {
    const missing = REQUIRED_ENV.filter(name => !process.env[name]);
    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(', ')}. See backend/.env.example.`);
        process.exit(1);
    }
    if (!process.env.GROQ_API_KEY) console.warn("GROQ_API_KEY is not set: AI meal planning will be unavailable.");

    connectCloudinary();
    await connectDB();

    const server = http.createServer(app);
    app.set('io', setupSocket(server));

    server.listen(port, () => console.log(`Server started on port ${port}`));
};

start().catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
});
