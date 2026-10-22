import 'dotenv/config';
import mongoose from "mongoose";
import connectDB from "../config/mongodb.js";
import categoryModel from "../models/categoryModel.js";

// Seeds the default grocery categories. Safe to run more than once.
const initialCategories = [
    {
        name: "Fresh Produce",
        value: "fresh_produce",
        subCategories: [
            { name: "Fruits", value: "fruits" },
            { name: "Vegetables", value: "vegetables" }
        ]
    },
    {
        name: "Dairy & Eggs",
        value: "dairy_eggs",
        subCategories: [
            { name: "Dairy Products", value: "dairy_products" },
            { name: "Eggs", value: "eggs" }
        ]
    },
    {
        name: "Meat & Seafood",
        value: "meat_seafood",
        subCategories: [
            { name: "Meat", value: "meat" },
            { name: "Seafood", value: "seafood" }
        ]
    },
    {
        name: "Pantry Staples",
        value: "pantry_staples",
        subCategories: [
            { name: "Rice", value: "rice" },
            { name: "Flour and Baking Supplies", value: "flour_baking" },
            { name: "Pasta & Noodles", value: "pasta_noodles" },
            { name: "Oils", value: "oils" }
        ]
    },
    {
        name: "Beverages",
        value: "beverages",
        subCategories: [
            { name: "Tea & Coffee", value: "tea_coffee" },
            { name: "Juices", value: "juices" },
            { name: "Soft Drinks", value: "soft_drinks" }
        ]
    },
    {
        name: "Snacks",
        value: "snacks",
        subCategories: [
            { name: "Chips", value: "chips" },
            { name: "Cookies", value: "cookies" }
        ]
    }
];

const initializeCategories = async () => {
    try {
        // Same connection (and database name) as the server
        await connectDB();

        for (const cat of initialCategories) {
            const exists = await categoryModel.exists({ value: cat.value });
            if (!exists) {
                await categoryModel.create(cat);
                console.log(`Created category: ${cat.name}`);
            } else {
                console.log(`Category already exists: ${cat.name}`);
            }
        }

        console.log("Initialization complete!");
        await mongoose.disconnect();
        process.exit(0);
    } catch (error) {
        console.error(error);
        process.exit(1);
    }
}

initializeCategories();
