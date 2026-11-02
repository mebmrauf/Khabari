import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });
import mongoose from 'mongoose';
import connectDB from '../config/mongodb.js';
import productModel from '../models/productModel.js';

async function main() {
    await connectDB();
    const products = await productModel.find({}).lean();
    for (const p of products) {
        console.log(`[${p._id}] ${p.name} (${p.nameBn}): ${p.image?.[0]}`);
    }
    await mongoose.disconnect();
}

main().catch(console.error);
