import 'dotenv/config';
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import connectDB from "../config/mongodb.js";
import userModel from "../models/userModel.js";
import storeModel from "../models/storeModel.js";
import productModel from "../models/productModel.js";
import categoryModel from "../models/categoryModel.js";
import recipeModel from "../models/recipeModel.js";

// Fills a demo database with sample shops, products, recipes and accounts so the UI can be explored.
// Only runs against a database whose name contains "demo", so real data is never touched:
//   MONGODB_DB=khabari_demo npm run seed:demo
const DB_NAME = process.env.MONGODB_DB || 'e-commerce';
const PASSWORD = 'demo12345';

const img = (id) => `https://images.unsplash.com/${id}?w=600&q=80`;

const CATEGORIES = [
    { name: "Fresh Produce", nameBn: "তাজা সবজি ও ফল", value: "fresh_produce", subCategories: [{ name: "Vegetables", nameBn: "সবজি", value: "vegetables" }, { name: "Fruits", nameBn: "ফল", value: "fruits" }] },
    { name: "Pantry Staples", nameBn: "নিত্যপ্রয়োজনীয়", value: "pantry_staples", subCategories: [{ name: "Rice", nameBn: "চাল", value: "rice" }, { name: "Lentils", nameBn: "ডাল", value: "lentils" }, { name: "Oils", nameBn: "তেল", value: "oils" }, { name: "Spices", nameBn: "মসলা", value: "spices" }] },
    { name: "Dairy & Eggs", nameBn: "দুধ ও ডিম", value: "dairy_eggs", subCategories: [{ name: "Eggs", nameBn: "ডিম", value: "eggs" }, { name: "Milk", nameBn: "দুধ", value: "milk" }] },
    { name: "Meat & Fish", nameBn: "মাছ ও মাংস", value: "meat_fish", subCategories: [{ name: "Chicken", nameBn: "মুরগি", value: "chicken" }, { name: "Fish", nameBn: "মাছ", value: "fish" }] },
];

const PRODUCTS = [
    ["Miniket Rice", "মিনিকেট চাল", 85, "kg", "pantry_staples", "rice", ["rice", "chal"], "photo-1586201375761-83865001e31c", true],
    ["Red Lentils", "মসুর ডাল", 140, "kg", "pantry_staples", "lentils", ["masoor dal", "lentils", "dal"], "photo-1612257416648-ee7a6c533b4f", true],
    ["Soybean Oil", "সয়াবিন তেল", 190, "l", "pantry_staples", "oils", ["oil"], "photo-1474979266404-7eaacbcd87c5", false],
    ["Turmeric Powder", "হলুদ গুঁড়া", 45, "pack", "pantry_staples", "spices", ["turmeric", "holud"], "photo-1615485500704-8e990f9900f7", false],
    ["Egg", "ডিম", 13, "pcs", "dairy_eggs", "eggs", ["eggs", "dim"], "photo-1582722872445-44dc5f7e3c8f", true],
    ["Fresh Milk", "তরল দুধ", 95, "l", "dairy_eggs", "milk", ["milk", "dudh"], "photo-1563636619-e9143da7973b", false],
    ["Onion", "পেঁয়াজ", 95, "kg", "fresh_produce", "vegetables", ["piyaj", "onions"], "photo-1618512496248-a07fe83aa8cb", true],
    ["Potato", "আলু", 45, "kg", "fresh_produce", "vegetables", ["alu", "potatoes"], "photo-1518977676601-b53f82aba655", false],
    ["Tomato", "টমেটো", 80, "kg", "fresh_produce", "vegetables", ["tomatoes"], null, false],
    ["Green Chilli", "কাঁচা মরিচ", 120, "kg", "fresh_produce", "vegetables", ["chilli", "morich"], "photo-1588252303782-cb80119abd6d", false],
    ["Banana", "কলা", 10, "pcs", "fresh_produce", "fruits", ["bananas", "kola"], "photo-1571771894821-ce9b6c11b08e", false],
    ["Broiler Chicken", "ব্রয়লার মুরগি", 210, "kg", "meat_fish", "chicken", ["chicken", "murgi"], "photo-1604503468506-a8da13d82791", true],
    ["Rui Fish", "রুই মাছ", 380, "kg", "meat_fish", "fish", ["rui", "fish", "mach"], null, false],
];

const SHOPS = [
    { owner: ["Karim Uddin", "karim@demo.khabari"], storeName: "Karim General Store", phone: "+8801822222222", street: "Shop 4, Pragati Sarani", area: "Merul Badda", lat: 23.7790, lng: 90.4270, fee: 40, min: 100, markup: 0.95 },
    { owner: ["Salma Begum", "salma@demo.khabari"], storeName: "Salma Fresh Mart", phone: "+8801933333333", street: "Road 9, Block C", area: "Badda", lat: 23.7835, lng: 90.4225, fee: 50, min: 200, markup: 1.0 },
    { owner: ["Habib Rahman", "habib@demo.khabari"], storeName: "Gulshan Daily Bazar", phone: "+8801744444444", street: "Road 45", area: "Gulshan 2", lat: 23.7925, lng: 90.4150, fee: 70, min: 300, markup: 1.08 },
];

const RECIPES = [
    ["Egg Fried Rice", "A quick weeknight dinner the whole family enjoys.", 25, 4, [["Miniket Rice", 400, "g"], ["Egg", 4, "pcs"], ["Onion", 150, "g"], ["Soybean Oil", 50, "ml"]], "photo-1603133872878-684f208fb84b"],
    ["Masoor Dal", "Comforting red lentil curry, perfect with rice.", 30, 4, [["Red Lentils", 250, "g"], ["Onion", 100, "g"], ["Turmeric Powder", 1, "pack"], ["Green Chilli", 20, "g"]], "photo-1546833999-b9f581a1996d"],
    ["Chicken Curry", "Classic Bengali-style chicken curry.", 50, 5, [["Broiler Chicken", 1, "kg"], ["Potato", 300, "g"], ["Onion", 250, "g"], ["Tomato", 200, "g"], ["Soybean Oil", 100, "ml"]], "photo-1603894584373-5ac82b2ae398"],
    ["Rui Fish Jhol", "Light fish curry with potatoes and tomato.", 40, 4, [["Rui Fish", 800, "g"], ["Potato", 250, "g"], ["Tomato", 150, "g"], ["Green Chilli", 20, "g"]], "photo-1626777552726-4a6b54c97e46"],
    ["Aloo Bhorta", "Mashed potato with mustard oil, onion and chilli.", 20, 4, [["Potato", 500, "g"], ["Onion", 80, "g"], ["Green Chilli", 15, "g"]], "photo-1585937421612-70a008356fbe"],
];

const RECIPE_BN = {
    'Egg Fried Rice': ['ডিমের ফ্রাইড রাইস', 'পরিবারের সবার জন্য দ্রুত তৈরি করা যায় এমন রাতের খাবার।'],
    'Masoor Dal': ['মসুর ডাল', 'গরম ভাতের সঙ্গে খাওয়ার জন্য ঘরোয়া মসুর ডাল।'],
    'Chicken Curry': ['মুরগির ঝোল', 'বাঙালি ঘরানায় রান্না করা মুরগির ঝোল।'],
    'Rui Fish Jhol': ['রুই মাছের ঝোল', 'আলু ও টমেটো দিয়ে হালকা রুই মাছের ঝোল।'],
    'Aloo Bhorta': ['আলুভর্তা', 'সরিষার তেল, পেঁয়াজ ও মরিচ দিয়ে মাখানো আলুভর্তা।'],
};
const UNIT_BN = { kg: 'কেজি', l: 'লিটার', pcs: 'পিস', pack: 'প্যাকেট' };

const seed = async () => {
    if (!DB_NAME.includes('demo')) {
        console.error(`Refusing to seed "${DB_NAME}". Run with a demo database, e.g. MONGODB_DB=khabari_demo npm run seed:demo`);
        process.exit(1);
    }
    await connectDB();
    await mongoose.connection.db.dropDatabase();
    // Recreate indexes (including the shop location index) after dropping
    await Promise.all([userModel, storeModel, productModel, categoryModel, recipeModel].map(model => model.syncIndexes()));

    const password = await bcrypt.hash(PASSWORD, 10);
    const makeUser = (name, email, extra = {}) => userModel.create({ name, email, password, emailVerified: true, ...extra });

    await categoryModel.insertMany(CATEGORIES);
    const products = await productModel.insertMany(PRODUCTS.map(([name, nameBn, price, unit, category, subCategory, aliases, photo, bestseller], i) => ({
        name, nameBn, price, unit, category, subCategory, aliases, bestseller,
        description: `${name} (${nameBn}), sold per ${unit}.`,
        descriptionBn: `${nameBn}। প্রতি ${UNIT_BN[unit] || unit} হিসেবে বিক্রি হয়।`,
        // null: the stock photo was wrong or dead; the app shows a placeholder until a real one is uploaded
        image: photo ? [img(photo)] : [],
        date: Date.now() - i * 1000,
    })));
    const byName = new Map(products.map(p => [p.name, p]));

    const customer = await makeUser('Rahim Ahmed', 'customer@demo.khabari', {
        phone: '+8801711111111',
        points: 120,
        address: { street: 'House 7, Road 3', area: 'Merul Badda', city: 'Dhaka', postcode: '1212', notes: '', location: { lat: 23.7806, lng: 90.4258 } },
        preferences: { dietaryRestrictions: [], budget: 3000, householdSize: 4 },
    });

    for (const [index, shop] of SHOPS.entries()) {
        const owner = await makeUser(shop.owner[0], shop.owner[1], { role: 'shopkeeper', phone: shop.phone });
        // Each shop stocks most products, at slightly different prices
        const inventory = products
            .filter((_, i) => (i + index) % 5 !== 0)
            .map(p => ({ product: p._id, price: Math.round(p.price * shop.markup), inStock: true }));
        const store = await storeModel.create({
            shopkeeper: owner._id,
            storeName: shop.storeName,
            phone: shop.phone,
            address: { street: shop.street, area: shop.area, city: 'Dhaka' },
            location: { type: 'Point', coordinates: [shop.lng, shop.lat] },
            deliveryRadiusKm: 4,
            deliveryFee: shop.fee,
            minOrder: shop.min,
            openTime: '00:00',
            closeTime: '00:00',
            nidNumber: `199${index}123456789`.slice(0, 13),
            status: 'Active',
            approvedAt: new Date(),
            inventory,
        });
        if (index === 0) {
            await makeUser('Dina Akter', 'rider@demo.khabari', { role: 'delivery', riderOf: store._id });
            const rider = await userModel.findOne({ email: 'rider@demo.khabari' });
            store.riders.push(rider._id);
            await store.save();
        }
    }

    for (const [title, description, prepTime, servingSize, ingredients, photo] of RECIPES) {
        await recipeModel.create({
            title, description, prepTime, servingSize,
            titleBn: RECIPE_BN[title][0],
            descriptionBn: RECIPE_BN[title][1],
            stepsBn: ["উপকরণ ধুয়ে প্রস্তুত করুন।", "পরিবারের পছন্দমতো রান্না করুন।", "গরম ভাতের সঙ্গে পরিবেশন করুন।"],
            author: customer._id,
            status: 'Approved',
            pointsAwarded: true,
            images: [img(photo)],
            steps: ['Wash and prepare the ingredients.', 'Cook following your family\'s favourite method.', 'Serve hot with rice.'],
            ingredients: ingredients.map(([name, quantity, unit]) => ({ name, nameBn: byName.get(name)?.nameBn || "", quantity, unit, product: byName.get(name)?._id || null })),
        });
    }

    console.log(`Demo data ready in "${DB_NAME}". Log in with password "${PASSWORD}":`);
    console.log('  customer@demo.khabari (customer), karim@demo.khabari (shopkeeper), rider@demo.khabari (rider)');
    await mongoose.disconnect();
    process.exit(0);
};

seed().catch((error) => {
    console.error(error);
    process.exit(1);
});
