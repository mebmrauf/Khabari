import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });
import mongoose from 'mongoose';
import connectDB from '../config/mongodb.js';
import productModel from '../models/productModel.js';
import { v2 as cloudinary } from 'cloudinary';
import path from 'path';

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_SECRET_KEY,
});

const SCRATCH = '/Users/bmrauf/.gemini/antigravity/brain/37c19353-be8e-41d0-9ee8-379acf32eb20/scratch';

const MAPPINGS = [
    {
        nameQuery: "Eggplant (Begun)",
        file: "eggplant.jpg",
        publicId: "eggplant-begun"
    },
    {
        nameQuery: "Bottle Gourd (Lau)",
        file: "bottle_gourd.jpg",
        publicId: "bottle-gourd-lau"
    },
    {
        nameQuery: "Pointed Gourd (Potol)",
        file: "potol.jpg",
        publicId: "pointed-gourd-potol"
    },
    {
        nameQuery: "Bitter Gourd (Korola)",
        file: "korola.jpg",
        publicId: "bitter-gourd-korola"
    },
    {
        nameQuery: "Fresh Lemon (Kagoji Lebu)",
        file: "lime.jpg",
        publicId: "kagoji-lebu"
    },
    {
        nameQuery: "Coriander Leaves (Dhone Pata)",
        file: "coriander.jpg",
        publicId: "coriander-dhone-pata"
    },
    {
        nameQuery: "Red Amaranth (Lal Shak)",
        file: "lal_shak_bunch.jpg",
        publicId: "red-amaranth-lal-shak"
    },
    {
        nameQuery: "Malabar Spinach (Pui Shak)",
        file: "pui_shak.jpg",
        publicId: "malabar-spinach-pui-shak"
    },
    {
        nameQuery: "Water Spinach (Kolmi Shak)",
        file: "kolmi_bunch.jpg",
        publicId: "water-spinach-kolmi-shak"
    },
    {
        nameQuery: "Green Papaya (Kacha Pepe)",
        file: "green_papaya.jpg",
        publicId: "green-papaya-kacha-pepe"
    },
    {
        nameQuery: "Green Coconut (Daab)",
        file: "daab_sale.jpg",
        publicId: "green-coconut-daab"
    },
    {
        nameQuery: "Crispy Toast Biscuit",
        file: "rusk_india.jpg",
        publicId: "crispy-toast-biscuit"
    },
    {
        nameQuery: "Puffed Rice (Muri)",
        file: "muri.jpg",
        publicId: "puffed-rice-muri"
    },
    {
        nameQuery: "Flattened Rice (Chira)",
        file: "chira.jpg",
        publicId: "flattened-rice-chira"
    },
    {
        nameQuery: "Padma Hilsa Fish (Ilish)",
        file: "ilish.jpg",
        publicId: "padma-hilsa-fish-ilish"
    },
    {
        nameQuery: "Katla Fish (River)",
        file: "katla.jpg",
        publicId: "katla-fish-river"
    },
    {
        nameQuery: "Fresh Tilapia Fish",
        file: "tilapia_fish.jpg",
        publicId: "fresh-tilapia-fish"
    }
];

async function main() {
    await connectDB();
    console.log('Connected to MongoDB Atlas');

    const uploadedUrls = {};

    for (const item of MAPPINGS) {
        const filePath = path.join(SCRATCH, item.file);
        console.log(`\nUploading ${item.file} to Cloudinary as khabari/products/${item.publicId}...`);

        try {
            const uploadResult = await cloudinary.uploader.upload(filePath, {
                folder: 'khabari/products',
                public_id: item.publicId,
                overwrite: true,
                resource_type: 'image'
            });

            const secureUrl = uploadResult.secure_url;
            console.log(`Uploaded: ${secureUrl}`);
            uploadedUrls[item.nameQuery] = secureUrl;

            // Update in MongoDB
            const updateResult = await productModel.updateOne(
                { name: item.nameQuery },
                { $set: { image: [secureUrl] } }
            );

            console.log(`MongoDB update for "${item.nameQuery}": matched ${updateResult.matchedCount}, modified ${updateResult.modifiedCount}`);
        } catch (err) {
            console.error(`Error processing ${item.nameQuery}:`, err.message);
        }
    }

    console.log('\n=========================================');
    console.log('Summary of Cloudinary URLs updated:');
    console.log(JSON.stringify(uploadedUrls, null, 2));
    console.log('=========================================');

    await mongoose.disconnect();
}

main().catch(console.error);
