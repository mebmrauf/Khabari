import mongoose from "mongoose";

// The database name is passed separately so MONGODB_URI can be any connection string
// (including Atlas URIs with query parameters)
const connectDB = async () => {
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI is not set. Copy backend/.env.example to backend/.env and fill it in.");
    }

    mongoose.connection.on('connected', () => console.log("MongoDB Connected"));
    mongoose.connection.on('error', (err) => console.error("MongoDB error:", err.message));

    await mongoose.connect(process.env.MONGODB_URI, {
        dbName: process.env.MONGODB_DB || 'e-commerce',
    });
}

export default connectDB;
