import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });
import mongoose from 'mongoose';
import connectDB from '../config/mongodb.js';
import productModel from '../models/productModel.js';
import categoryModel from '../models/categoryModel.js';
import storeModel from '../models/storeModel.js';

const img = (id) => [`https://images.unsplash.com/${id}?w=600&q=80`];
// Stock photos that showed something else (a mug for bottle gourd, a vinyl record for beef) or no
// longer load were removed: a wrong photo is worse than none. Upload a real one in the admin panel.
const NO_PHOTO = [];

// Subcategory definitions to ensure are registered in the category model
const SUB_CATEGORIES_TO_ENSURE = {
    fresh_produce: [
        { name: "Vegetables", nameBn: "সবজি", value: "vegetables" },
        { name: "Fruits", nameBn: "ফল", value: "fruits" },
        { name: "Leafy Greens", nameBn: "শাক", value: "greens" }
    ],
    pantry_staples: [
        { name: "Rice", nameBn: "চাল", value: "rice" },
        { name: "Lentils", nameBn: "ডাল", value: "lentils" },
        { name: "Oils", nameBn: "তেল", value: "oils" },
        { name: "Spices", nameBn: "মসলা", value: "spices" },
        { name: "Flour & Atta", nameBn: "আটা ও ময়দা", value: "flour" },
        { name: "Sugar & Salt", nameBn: "চিনি ও লবণ", value: "sugar_salt" },
        { name: "Tea & Coffee", nameBn: "চা ও কফি", value: "beverages" },
        { name: "Snacks & Dry Food", nameBn: "নাস্তা ও শুকনো খাবার", value: "snacks" }
    ],
    dairy_eggs: [
        { name: "Eggs", nameBn: "ডিম", value: "eggs" },
        { name: "Milk", nameBn: "দুধ", value: "milk" },
        { name: "Butter & Ghee", nameBn: "মাখন ও ঘি", value: "butter_ghee" },
        { name: "Yogurt & Curd", nameBn: "দই", value: "yogurt" }
    ],
    meat_fish: [
        { name: "Chicken", nameBn: "মুরগি", value: "chicken" },
        { name: "Beef", nameBn: "গরুর মাংস", value: "beef" },
        { name: "Mutton", nameBn: "খাসির মাংস", value: "mutton" },
        { name: "Fish", nameBn: "মাছ", value: "fish" },
        { name: "Prawn & Shrimp", nameBn: "চিংড়ি", value: "prawn" }
    ]
};

// 55 new authentic grocery items
const NEW_PRODUCTS = [
    // --- Fresh Produce: Vegetables ---
    {
        name: "Eggplant (Begun)",
        nameBn: "গোল বেগুন",
        description: "Fresh purple round eggplant, perfect for begun bhaja and curry.",
        descriptionBn: "তাজা গোল বেগুন, বেগুন ভাজা ও তরকারির জন্য আদর্শ।",
        price: 60,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["eggplant", "brinjal", "begun", "aubergine"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631631/khabari/products/eggplant-begun.jpg"],
        bestseller: true
    },
    {
        name: "Cauliflower (Fulkopi)",
        nameBn: "ফুলকপি",
        description: "Fresh farm-picked white cauliflower head.",
        descriptionBn: "ক্ষেত থেকে তোলা সতেজ ও তাজা ফুলকপি।",
        price: 40,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["cauliflower", "fulkopi", "gobi"],
        image: ["https://images.unsplash.com/photo-1568584711075-3d021a7c3ca3?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Cabbage (Badhakopi)",
        nameBn: "বাঁধাকপি",
        description: "Crisp green cabbage, great for bhaji and salads.",
        descriptionBn: "মুচমুচে সবুজ বাঁধাকপি, ভাজি ও সালাদের জন্য চমৎকার।",
        price: 35,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["cabbage", "badhakopi", "patta gobi"],
        image: ["https://images.unsplash.com/photo-1594282486552-05b4d80fbb9f?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Bottle Gourd (Lau)",
        nameBn: "কচি লাউ",
        description: "Tender and sweet local bottle gourd, delicious with shrimp or dal.",
        descriptionBn: "কচি ও মিষ্টি দেশি লাউ, চিংড়ি বা ডাল দিয়ে রান্নার জন্য উপযোগী।",
        price: 55,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["bottle gourd", "lau", "kaddu"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631632/khabari/products/bottle-gourd-lau.jpg"],
        bestseller: true
    },
    {
        name: "Bitter Gourd (Korola)",
        nameBn: "তাজা করলা",
        description: "Fresh bitter gourd, packed with nutrition and ideal for crispy fry.",
        descriptionBn: "পুষ্টিগুণে ভরপুর তাজা করলা, মচমচে ভাজির জন্য সেরা।",
        price: 80,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["bitter gourd", "korola", "karela", "uche"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631634/khabari/products/bitter-gourd-korola.jpg"],
        bestseller: false
    },
    {
        name: "Pointed Gourd (Potol)",
        nameBn: "পটল",
        description: "Fresh green pointed gourd, essential for everyday Bengali cooking.",
        descriptionBn: "তাজা সবুজ পটল, নিত্যদিনের সুস্বাদু তরকারির জন্য।",
        price: 70,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["pointed gourd", "potol", "parwal"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631633/khabari/products/pointed-gourd-potol.jpg"],
        bestseller: false
    },
    {
        name: "Okra / Ladies Finger (Dherosh)",
        nameBn: "ঢেঁড়শ",
        description: "Tender green ladyfingers, perfect for bhaji and shorshe shobji.",
        descriptionBn: "কচি সবুজ ঢেঁড়শ, সুস্বাদু ভাজি ও সবজি রান্নার উপযোগী।",
        price: 60,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["okra", "ladies finger", "dherosh", "bhindi"],
        image: ["https://images.unsplash.com/photo-1425543103986-22abb7d7e8d2?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Green Papaya (Kacha Pepe)",
        nameBn: "কাঁচা পেঁপে",
        description: "Firm green papaya, great for light broths, dal, and bhorta.",
        descriptionBn: "টাটকা কাঁচা পেঁপে, ঝোল ও ভর্তার জন্য অত্যন্ত উপকারী।",
        price: 40,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["green papaya", "kacha pepe", "papaya"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631641/khabari/products/green-papaya-kacha-pepe.jpg"],
        bestseller: false
    },
    {
        name: "Fresh Lemon (Kagoji Lebu)",
        nameBn: "কাগুজি লেবু",
        description: "Juicy, aromatic local Kagoji lemons.",
        descriptionBn: "সুগন্ধি ও রসে ভরা দেশি কাগুজি লেবু।",
        price: 20,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["lemon", "lebu", "lime", "kagoji lebu"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631636/khabari/products/kagoji-lebu.jpg"],
        bestseller: true
    },
    {
        name: "Coriander Leaves (Dhone Pata)",
        nameBn: "ধনে পাতা",
        description: "Fragrant fresh green coriander bundle to garnish everyday meals.",
        descriptionBn: "রান্নায় সুঘ্রাণ ও স্বাদ বাড়াতে তাজা ধনে পাতার আঁটি।",
        price: 15,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["coriander", "dhone pata", "cilantro"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631637/khabari/products/coriander-dhone-pata.jpg"],
        bestseller: true
    },
    {
        name: "Mint Leaves (Pudina Pata)",
        nameBn: "পুদিনা পাতা",
        description: "Fresh aromatic garden mint leaves, great for chutneys and drinks.",
        descriptionBn: "চাটনি ও শরবতের জন্য সতেজ সুগন্ধি পুদিনা পাতা।",
        price: 15,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["mint", "pudina", "pudina pata"],
        image: ["https://images.unsplash.com/photo-1628556270448-4d4e4148e1b1?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Capsicum (Green Bell Pepper)",
        nameBn: "সবুজ ক্যাপসিকাম",
        description: "Crisp and fresh green bell peppers for stir-fries and fried rice.",
        descriptionBn: "ফ্রাইড রাইস ও চাইনিজ রান্নার জন্য তাজা সবুজ ক্যাপসিকাম।",
        price: 180,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "vegetables",
        aliases: ["capsicum", "bell pepper", "shimla morich"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793628655/khabari/products/bell-peppers.jpg"],
        bestseller: false
    },

    // --- Fresh Produce: Leafy Greens ---
    {
        name: "Spinach (Palong Shak)",
        nameBn: "পালং শাক",
        description: "Nutritious and fresh local spinach leaves bundle.",
        descriptionBn: "আয়রন ও পুষ্টিতে ভরপুর সতেজ তাজা পালং শাকের আঁটি।",
        price: 25,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "greens",
        aliases: ["spinach", "palong shak", "shak"],
        image: ["https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Red Amaranth (Lal Shak)",
        nameBn: "লাল শাক",
        description: "Fresh red amaranth greens, traditional favorite with steamed rice.",
        descriptionBn: "গরম ভাতের সাথে খাওয়ার জন্য সুস্বাদু ও পুষ্টিকর লাল শাক।",
        price: 20,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "greens",
        aliases: ["lal shak", "red amaranth", "shak"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631638/khabari/products/red-amaranth-lal-shak.jpg"],
        bestseller: true
    },
    {
        name: "Malabar Spinach (Pui Shak)",
        nameBn: "পুঁই শাক",
        description: "Healthy and tender Malabar spinach, classic with fish head or pumpkin.",
        descriptionBn: "মাছের মাথা বা কুমড়া দিয়ে রান্নার জন্য সেরা কচি পুঁই শাক।",
        price: 30,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "greens",
        aliases: ["pui shak", "malabar spinach"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631639/khabari/products/malabar-spinach-pui-shak.jpg"],
        bestseller: false
    },
    {
        name: "Water Spinach (Kolmi Shak)",
        nameBn: "কলমি শাক",
        description: "Fresh crunchy water spinach, quick and easy for garlic stir-fry.",
        descriptionBn: "রসুন দিয়ে ভাজির জন্য মুচমুচে ও তাজা কলমি শাক।",
        price: 15,
        unit: "bundle",
        category: "fresh_produce",
        subCategory: "greens",
        aliases: ["kolmi shak", "water spinach"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631640/khabari/products/water-spinach-kolmi-shak.jpg"],
        bestseller: false
    },

    // --- Fresh Produce: Fruits ---
    {
        name: "Apple (Fuji)",
        nameBn: "ফুজি আপেল",
        description: "Crisp, sweet, and juicy imported Fuji apples.",
        descriptionBn: "মিষ্টি ও রসালো তাজা ফুজি আপেল।",
        price: 260,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["apple", "apel", "fuji apple"],
        image: ["https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Sweet Orange (Malta)",
        nameBn: "মিষ্টি মাল্টা",
        description: "Rich in vitamin C, sweet and juicy green-yellow malta.",
        descriptionBn: "ভিটামিন সি সমৃদ্ধ মিষ্টি ও রসে ভরা মাল্টা।",
        price: 220,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["malta", "orange", "komola"],
        image: ["https://images.unsplash.com/photo-1547514701-42782101795e?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Fresh Guava (Peara)",
        nameBn: "থাই পেয়ারা",
        description: "Crispy and sweet local Thai guava, rich in dietary fiber.",
        descriptionBn: "মিষ্টি ও মুচমুচে তাজা থাই পেয়ারা।",
        price: 80,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["guava", "peara"],
        image: ["https://images.unsplash.com/photo-1536511135898-fe6c3e34b953?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Green Coconut (Daab)",
        nameBn: "কচি ডাব",
        description: "Sweet, refreshing and electrolyte-rich green coconut water.",
        descriptionBn: "প্রাকৃতিক খনিজ ও ইলেক্ট্রোলাইট সমৃদ্ধ মিষ্টি কচি ডাব।",
        price: 90,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["green coconut", "daab", "coconut"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631642/khabari/products/green-coconut-daab.jpg"],
        bestseller: true
    },
    {
        name: "Ripe Mango (Himsagar)",
        nameBn: "হিমসাগর আম",
        description: "Premium naturally ripened sweet Himsagar mangoes.",
        descriptionBn: "সুস্বাদু ও মিষ্টি গাছপাকা হিমসাগর আম।",
        price: 130,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["mango", "aam", "himsagar"],
        image: ["https://images.unsplash.com/photo-1553279768-865429fa0078?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Juicy Watermelon (Tormuj)",
        nameBn: "লাল তরমুজ",
        description: "Hydrating, sweet and vibrant red watermelon.",
        descriptionBn: "মিষ্টি ও রসালো লাল তরমুজ।",
        price: 160,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["watermelon", "tormuj"],
        image: ["https://images.unsplash.com/photo-1587049352846-4a222e784d38?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Honey Sweet Pineapple",
        nameBn: "মধুপুরী আনারস",
        description: "Sweet and tangy Madhupur pineapple, fully ripe.",
        descriptionBn: "রসে টইটুম্বুর মিষ্টি মধুপুরী আনারস।",
        price: 50,
        unit: "pcs",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["pineapple", "anaros"],
        image: ["https://images.unsplash.com/photo-1550258987-190a2d41a8ba?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Pomegranate (Bedana)",
        nameBn: "লাল বেদানা",
        description: "Ruby red sweet pomegranate seeds, loaded with antioxidants.",
        descriptionBn: "লাল টুকটুকে মিষ্টি দানাদার বেদানা।",
        price: 360,
        unit: "kg",
        category: "fresh_produce",
        subCategory: "fruits",
        aliases: ["pomegranate", "bedana", "dalim"],
        image: ["https://images.unsplash.com/photo-1541344999736-83eca272f6fc?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Rice ---
    {
        name: "Nazirshail Rice",
        nameBn: "নাজিরশাইল চাল",
        description: "Slender grain, premium aged Nazirshail rice for fluffy everyday meals.",
        descriptionBn: "চিকন ও ঝরঝরে প্রিমিয়াম নাজিরশাইল চাল।",
        price: 90,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "rice",
        aliases: ["nazirshail", "rice", "chal"],
        image: ["https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Chinigura Polao Rice",
        nameBn: "সুগন্ধি চিনিগুঁড়া পোলাও চাল",
        description: "Aromatic small grain Chinigura rice, classic for biryani, polao, and payesh.",
        descriptionBn: "পোলাও, বিরিয়ানি ও পায়েসের জন্য সুবাসিত চিনিগুঁড়া চাল।",
        price: 150,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "rice",
        aliases: ["chinigura", "polao chal", "aromatic rice", "payesh chal"],
        image: ["https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Basmati Rice Premium",
        nameBn: "প্রিমিয়াম বাসমতী চাল",
        description: "Long grain aromatic Basmati rice, ideal for royal biryani dishes.",
        descriptionBn: "বিরিয়ানির জন্য উৎকৃষ্ট মানের লম্বা দানার সুগন্ধি বাসমতী চাল।",
        price: 280,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "rice",
        aliases: ["basmati", "basmati rice", "biryani rice"],
        image: ["https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Red Brown Rice (Lal Chal)",
        nameBn: "ঢেঁকি ছাঁটা লাল চাল",
        description: "Unpolished red rice, high in fiber and low in glycemic index.",
        descriptionBn: "স্বাস্থ্যকর ও ফাইবার সমৃদ্ধ ঢেঁকি ছাঁটা লাল চাল।",
        price: 110,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "rice",
        aliases: ["brown rice", "red rice", "lal chal"],
        image: ["https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Lentils ---
    {
        name: "Moong Dal (Yellow Split)",
        nameBn: "সোনালী মুগ ডাল",
        description: "Roasted fragrant yellow moong dal for khichuri and dal fry.",
        descriptionBn: "খিচুড়ি ও ভাজা ডালের জন্য সুস্বাদু সোনালী মুগ ডাল।",
        price: 170,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "lentils",
        aliases: ["moong dal", "mung dal", "yellow lentils"],
        image: ["https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Chana Dal (Booter Dal)",
        nameBn: "বুটের ডাল / ছোলার ডাল",
        description: "Split Bengal gram lentils, delicious with beef or halwa.",
        descriptionBn: "মাংস দিয়ে রান্না বা হালুয়ার জন্য সেরা বুটের ডাল।",
        price: 125,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "lentils",
        aliases: ["chana dal", "booter dal", "bengal gram"],
        image: ["https://images.unsplash.com/photo-1515543237350-b3eea1ec8082?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Whole Chickpeas (Chhola)",
        nameBn: "আমদানি করা ছোলা",
        description: "Clean whole brown chickpeas, great for bhuna snacks and iftar.",
        descriptionBn: "ছোলা ভুনার জন্য পরিষ্কার ও পুষ্টিকর ছোলা বুট।",
        price: 115,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "lentils",
        aliases: ["chhola", "chickpeas", "gram", "garbanzo"],
        image: ["https://images.unsplash.com/photo-1515543237350-b3eea1ec8082?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Oils ---
    {
        name: "Pure Mustard Oil (Radhuni)",
        nameBn: "খাঁটি সরিষার তেল",
        description: "Pungent and cold-pressed pure mustard oil for bhorta, achar, and fish.",
        descriptionBn: "ভর্তা, ইলিশ ও আচার তৈরিতে আসল ঝাঁঝালো খাঁটি সরিষার তেল।",
        price: 260,
        unit: "l",
        category: "pantry_staples",
        subCategory: "oils",
        aliases: ["mustard oil", "sorishar tel", "sarson oil"],
        image: ["https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Sunflower Cooking Oil",
        nameBn: "সানফ্লাওয়ার তেল",
        description: "Light, healthy, and low-cholesterol sunflower cooking oil.",
        descriptionBn: "হৃদরোগীদের জন্য স্বাস্থ্যকর ও হালকা সানফ্লাওয়ার রান্নার তেল।",
        price: 240,
        unit: "l",
        category: "pantry_staples",
        subCategory: "oils",
        aliases: ["sunflower oil", "cooking oil"],
        image: ["https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Spices ---
    {
        name: "Red Chilli Powder (Morich Gura)",
        nameBn: "শুকনা মরিচ গুঁড়া",
        description: "Spicy and richly colored ground red chilli powder.",
        descriptionBn: "ঝাল ও সুন্দর রঙের খাঁটি শুকনা মরিচ গুঁড়া।",
        price: 55,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["chilli powder", "morich gura", "red pepper"],
        image: ["https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Cumin Powder (Jeera Gura)",
        nameBn: "জিরা গুঁড়া",
        description: "Aromatic freshly ground cumin powder for curries and stews.",
        descriptionBn: "তরকারির স্বাদ ও সুবাস বাড়াতে তাজা ভাজা জিরা গুঁড়া।",
        price: 75,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["cumin", "jeera", "zeera", "jeera powder"],
        image: ["https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Coriander Powder (Dhania Gura)",
        nameBn: "ধনিয়া গুঁড়া",
        description: "Pure roasted coriander powder, an essential curry spice base.",
        descriptionBn: "রান্নার প্রধান মসলা খাঁটি ধনিয়া গুঁড়া।",
        price: 45,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["coriander powder", "dhania", "dhonia gura"],
        image: ["https://images.unsplash.com/photo-1615485500704-8e990f9900f7?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Special Garam Masala Mix",
        nameBn: "স্পেশাল গরম মসলা",
        description: "Rich blend of cardamom, cinnamon, cloves, and mace for meat & biryani.",
        descriptionBn: "মাংস ও বিরিয়ানির জন্য বিশেষ সুগন্ধি গরম মসলার মিশ্রণ।",
        price: 90,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["garam masala", "meat masala", "biryani masala"],
        image: ["https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Cinnamon Sticks (Daruchini)",
        nameBn: "দারুচিনি",
        description: "Fragrant sweet cinnamon barks for rice and curry dishes.",
        descriptionBn: "মাংস ও মিষ্টি খাবারের জন্য সুগন্ধি মিষ্টি দারুচিনি।",
        price: 85,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["cinnamon", "daruchini", "dalchini"],
        image: ["https://images.unsplash.com/photo-1509358271058-acd22cc93898?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Green Cardamom (Elachi)",
        nameBn: "সবুজ এলাচ",
        description: "Intensely fragrant premium green cardamom pods.",
        descriptionBn: "প্রিমিয়াম কোয়ালিটির সুগন্ধি ছোট এলাচ।",
        price: 220,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["cardamom", "elachi", "elaichi"],
        image: ["https://images.unsplash.com/photo-1541832676-9b763b0239ab?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Bay Leaves (Tejpata)",
        nameBn: "শুকনো তেজপাতা",
        description: "Dried aromatic bay leaves for fragrant meat curries and dals.",
        descriptionBn: "রান্নায় সুঘ্রাণের জন্য শুকনা তেজপাতা।",
        price: 30,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "spices",
        aliases: ["bay leaves", "tejpata"],
        image: ["https://images.unsplash.com/photo-1509358271058-acd22cc93898?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Flour & Atta ---
    {
        name: "Fresh Whole Wheat Atta",
        nameBn: "লাল গমের আটা",
        description: "Stone-ground whole wheat atta for soft, fiber-rich rotis.",
        descriptionBn: "নরম ও স্বাস্থ্যকর রুটি তৈরির জন্য লাল গমের আটা।",
        price: 65,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "flour",
        aliases: ["atta", "wheat flour", "flour", "roti atta"],
        image: ["https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Fine Maida (Refined Flour)",
        nameBn: "ময়দা",
        description: "Refined wheat flour, ideal for parathas, luchi, and baking.",
        descriptionBn: "লুচি, পরোটা ও কেক তৈরির জন্য মিহি ময়দা।",
        price: 75,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "flour",
        aliases: ["maida", "all purpose flour", "flour", "refined flour"],
        image: ["https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Semolina (Suji)",
        nameBn: "রোস্টেড সুজি",
        description: "Clean wheat semolina, perfect for sweet halwa and breakfast snacks.",
        descriptionBn: "সুস্বাদু হালুয়া ও নাস্তার জন্য পরিষ্কার দানাদার সুজি।",
        price: 50,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "flour",
        aliases: ["suji", "semolina", "rawa"],
        image: ["https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Sugar & Salt ---
    {
        name: "Refined White Sugar (Chini)",
        nameBn: "সাদা চিনি",
        description: "Crystalline refined cane sugar for tea, sweets, and desserts.",
        descriptionBn: "চা, পায়েস ও মিষ্টি তৈরির জন্য পরিষ্কার দানাদার চিনি।",
        price: 135,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "sugar_salt",
        aliases: ["sugar", "chini", "white sugar"],
        image: ["https://images.unsplash.com/photo-1581441363689-1f3c3c414635?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Iodized Vacuum Salt (Lobon)",
        nameBn: "আয়োডিনযুক্ত লবণ",
        description: "Pure vacuum refined iodized salt for everyday cooking.",
        descriptionBn: "দৈনন্দিন রান্নার জন্য আয়োডিনযুক্ত পরিশোধিত লবণ।",
        price: 40,
        unit: "kg",
        category: "pantry_staples",
        subCategory: "sugar_salt",
        aliases: ["salt", "lobon", "table salt"],
        image: ["https://images.unsplash.com/photo-1518110925495-5fe2fda0442c?w=600&q=80"],
        bestseller: true
    },

    // --- Pantry Staples: Tea & Beverages ---
    {
        name: "Ispahani Mirzapore Tea Leaves",
        nameBn: "ইস্পাহানি মির্জাপুর চা",
        description: "Rich color and strong aroma blend of prime black tea leaves.",
        descriptionBn: "কড়া লিকার ও চমৎকার স্বাদের ব্ল্যাক টি পাতা।",
        price: 115,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "beverages",
        aliases: ["tea", "cha", "tea leaves", "black tea"],
        image: ["https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Nescafe Classic Coffee",
        nameBn: "নেসক্যাফে ক্লাসিক কফি",
        description: "100% pure instant coffee with a rich and invigorating taste.",
        descriptionBn: "তৎক্ষণাৎ রিফ্রেশমেন্টের জন্য জনপ্রিয় ইনস্ট্যান্ট কফি।",
        price: 380,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "beverages",
        aliases: ["coffee", "nescafe", "instant coffee"],
        image: ["https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&q=80"],
        bestseller: false
    },

    // --- Pantry Staples: Snacks & Dry Food ---
    {
        name: "Puffed Rice (Muri)",
        nameBn: "মুচমুচে মুড়ি",
        description: "Crunchy, light and clean local puffed rice for evening snacks.",
        descriptionBn: "চানাচুর বা চায়ের সাথে খাওয়ার জন্য মচমচে দেশি মুড়ি।",
        price: 45,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "snacks",
        aliases: ["muri", "puffed rice"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631644/khabari/products/puffed-rice-muri.jpg"],
        bestseller: true
    },
    {
        name: "Flattened Rice (Chira)",
        nameBn: "পাতলা চিড়া",
        description: "Clean pressed rice flakes, delicious with banana and sweet curd.",
        descriptionBn: "দই ও কলার সাথে খাওয়ার জন্য পরিষ্কার পাতলা চিড়া।",
        price: 60,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "snacks",
        aliases: ["chira", "flattened rice", "poha"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631645/khabari/products/flattened-rice-chira.jpg"],
        bestseller: false
    },
    {
        name: "Crispy Toast Biscuit",
        nameBn: "টোস্ট বিস্কুট",
        description: "Golden crispy oven-baked tea toast rusks.",
        descriptionBn: "চায়ের সাথে খাওয়ার জন্য মচমচে গোল্ডেন টোস্ট বিস্কুট।",
        price: 65,
        unit: "pack",
        category: "pantry_staples",
        subCategory: "snacks",
        aliases: ["toast", "rusk", "biscuit"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631643/khabari/products/crispy-toast-biscuit.jpg"],
        bestseller: false
    },

    // --- Dairy & Eggs ---
    {
        name: "Farm Duck Eggs (Haser Dim)",
        nameBn: "হাঁসের ডিম",
        description: "Rich and large duck eggs, deep yellow yolks.",
        descriptionBn: "বড় সাইজের পুষ্টিকর ও সুস্বাদু তাজা হাঁসের ডিম।",
        price: 75,
        unit: "pack", // 4 pcs pack
        category: "dairy_eggs",
        subCategory: "eggs",
        aliases: ["duck egg", "haser dim", "eggs"],
        image: ["https://images.unsplash.com/photo-1516448620398-c5f44bf9f441?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Aarong Sweet Curd (Mishti Doi)",
        nameBn: "আড়ং মিষ্টি দই",
        description: "Traditional sweet dessert curd made from pure cow milk in an earthen pot.",
        descriptionBn: "খাঁটি দুধের সুস্বাদু ঐতিহ্যবাহী বগুড়ার মিষ্টি দই।",
        price: 140,
        unit: "pack",
        category: "dairy_eggs",
        subCategory: "yogurt",
        aliases: ["mishti doi", "sweet curd", "doi", "yogurt"],
        image: ["https://images.unsplash.com/photo-1571212515416-fef01fc43637?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Plain Sour Curd (Tok Doi)",
        nameBn: "টক দই",
        description: "Fresh probiotic-rich plain sour curd for cooking and raita.",
        descriptionBn: "মাংস মেরিনেট ও রান্নার জন্য স্বাস্থ্যকর খাঁটি টক দই।",
        price: 90,
        unit: "pack",
        category: "dairy_eggs",
        subCategory: "yogurt",
        aliases: ["tok doi", "sour curd", "plain yogurt"],
        image: ["https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&q=80"],
        bestseller: false
    },
    {
        name: "Pure Cow Ghee (Gawa Ghee)",
        nameBn: "খাঁটি গাওয়া ঘি",
        description: "Rich golden aromatic clarified butter from pasture-fed cow milk.",
        descriptionBn: "পোলাও ও খাবারের স্বাদ ও গন্ধ বাড়াতে খাঁটি গাওয়া ঘি।",
        price: 450,
        unit: "pack",
        category: "dairy_eggs",
        subCategory: "butter_ghee",
        aliases: ["ghee", "cow ghee", "clarified butter", "gawa ghee"],
        image: ["https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Salted Table Butter",
        nameBn: "টেবিল বাটার",
        description: "Creamy pasteurized salted dairy butter for breakfast toast.",
        descriptionBn: "সকালের নাস্তায় পাউরুটি ও টোস্টের সাথে খাওয়ার মাখন।",
        price: 120,
        unit: "pack",
        category: "dairy_eggs",
        subCategory: "butter_ghee",
        aliases: ["butter", "makhon", "table butter"],
        image: ["https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=600&q=80"],
        bestseller: false
    },

    // --- Meat & Fish ---
    {
        name: "Fresh Beef (With Bone)",
        nameBn: "দেশি গরুর মাংস (হাড়সহ)",
        description: "Freshly butchered halal beef with prime cut bones and meat.",
        descriptionBn: "টাটকা হালাল দেশি গরুর মাংস (হাড় ও চর্বিসহ)।",
        price: 750,
        unit: "kg",
        category: "meat_fish",
        subCategory: "beef",
        aliases: ["beef", "gorur mangsho", "meat"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793628647/khabari/products/fresh-beef.jpg"],
        bestseller: true
    },
    {
        name: "Fresh Mutton (Khasi)",
        nameBn: "খাসির মাংস",
        description: "Tender, juicy, and halal local mutton meat cuts.",
        descriptionBn: "তাজা ও নরম দেশি কচি খাসির মাংস।",
        price: 1100,
        unit: "kg",
        category: "meat_fish",
        subCategory: "mutton",
        aliases: ["mutton", "khasir mangsho", "goat meat"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793628648/khabari/products/fresh-mutton.jpg"],
        bestseller: false
    },
    {
        name: "Sonali Chicken (Semi-Deshi)",
        nameBn: "সোনালী মুরগি",
        description: "Firm-textured, flavorful semi-native Sonali chicken.",
        descriptionBn: "দেশি মুরগির স্বাদের তাজা সোনালী মুরগি।",
        price: 320,
        unit: "kg",
        category: "meat_fish",
        subCategory: "chicken",
        aliases: ["sonali chicken", "chicken", "murgi"],
        image: ["https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Padma Hilsa Fish (Ilish)",
        nameBn: "পদ্মার ইলিশ মাছ",
        description: "Authentic, silvery, flavorful Padma Hilsa, rich in healthy omega-3.",
        descriptionBn: "চাঁদপুরের পদ্মার রূপালি ইলিশ, অতুলনীয় স্বাদ ও ঘ্রাণ।",
        price: 1250,
        unit: "kg",
        category: "meat_fish",
        subCategory: "fish",
        aliases: ["ilish", "hilsa", "elish", "fish"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631647/khabari/products/padma-hilsa-fish-ilish.jpg"],
        bestseller: true
    },
    {
        name: "Katla Fish (River)",
        nameBn: "নদীর তাজা কাতলা মাছ",
        description: "Freshwater river Katla, delicious in light curry or deep fried.",
        descriptionBn: "নদীর তাজা বড় কাতলা মাছ, কালিয়া ও ঝোলের জন্য সেরা।",
        price: 420,
        unit: "kg",
        category: "meat_fish",
        subCategory: "fish",
        aliases: ["katla", "fish", "katol"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631648/khabari/products/katla-fish-river.jpg"],
        bestseller: false
    },
    {
        name: "Fresh Tiger Prawn (Bagda Chingri)",
        nameBn: "বাগদা চিংড়ি",
        description: "Medium to large fresh tiger prawns for malaikari or bhuna.",
        descriptionBn: "চিংড়ি মালাইকারি ও দো-পেঁয়াজির জন্য সুস্বাদু বাগদা চিংড়ি।",
        price: 650,
        unit: "kg",
        category: "meat_fish",
        subCategory: "prawn",
        aliases: ["prawn", "chingri", "shrimp", "bagda chingri"],
        image: ["https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?w=600&q=80"],
        bestseller: true
    },
    {
        name: "Fresh Tilapia Fish",
        nameBn: "জীবন্ত তেলাপিয়া মাছ",
        description: "Freshly caught live tilapia fish, great everyday budget fish.",
        descriptionBn: "নিত্যদিনের রান্নার জন্য তাজা ও সুস্বাদু তেলাপিয়া মাছ।",
        price: 200,
        unit: "kg",
        category: "meat_fish",
        subCategory: "fish",
        aliases: ["tilapia", "fish"],
        image: ["https://res.cloudinary.com/xgvong7q/image/upload/v1793631649/khabari/products/fresh-tilapia-fish.jpg"],
        bestseller: false
    }
];

async function run() {
    console.log("Connecting to database...");
    await connectDB();

    console.log(`\nEnsuring subcategories in categories collection...`);
    for (const [catVal, subs] of Object.entries(SUB_CATEGORIES_TO_ENSURE)) {
        const cat = await categoryModel.findOne({ value: catVal });
        if (!cat) continue;
        let modified = false;
        for (const s of subs) {
            const exists = cat.subCategories.some(sub => sub.value === s.value);
            if (!exists) {
                cat.subCategories.push(s);
                modified = true;
                console.log(`  + Added subcategory "${s.name}" (${s.value}) to ${cat.name}`);
            }
        }
        if (modified) await cat.save();
    }

    const currentCount = await productModel.countDocuments();
    console.log(`\nCurrent total products in database: ${currentCount}`);
    console.log(`Adding ${NEW_PRODUCTS.length} new products to catalogue...`);

    const now = Date.now();
    const createdProducts = [];
    for (let i = 0; i < NEW_PRODUCTS.length; i++) {
        const p = NEW_PRODUCTS[i];
        // Check if product already exists by name
        let doc = await productModel.findOne({ name: p.name });
        if (!doc) {
            doc = await productModel.create({
                ...p,
                date: now - i * 1000 // slightly distinct timestamps
            });
            createdProducts.push(doc);
            console.log(`  + [${i + 1}/${NEW_PRODUCTS.length}] Created: "${doc.name}" (৳${doc.price})`);
        } else {
            console.log(`  ~ Exists: "${doc.name}"`);
            createdProducts.push(doc);
        }
    }

    const finalCount = await productModel.countDocuments();
    console.log(`\nFinal total products in catalogue: ${finalCount}`);

    // Update inventories for all stores
    const stores = await storeModel.find();
    console.log(`\nUpdating inventory across ${stores.length} store(s)...`);

    for (const store of stores) {
        let addedCount = 0;
        const existingProductIds = new Set(store.inventory.map(item => item.product.toString()));

        // Calculate approximate markup from existing inventory
        let markupRatio = 1.0;
        if (store.inventory.length > 0) {
            const sample = store.inventory[0];
            const sampleDoc = createdProducts.find(p => p._id.toString() === sample.product.toString()) || await productModel.findById(sample.product);
            if (sampleDoc && sampleDoc.price > 0) {
                markupRatio = sample.price / sampleDoc.price;
            }
        }

        for (const product of createdProducts) {
            if (!existingProductIds.has(product._id.toString())) {
                const storePrice = Math.round(product.price * markupRatio);
                store.inventory.push({
                    product: product._id,
                    price: storePrice,
                    inStock: true
                });
                addedCount++;
            }
        }

        if (addedCount > 0) {
            await store.save();
            console.log(`  * Updated "${store.storeName}": added ${addedCount} products to inventory (Total: ${store.inventory.length})`);
        } else {
            console.log(`  * "${store.storeName}" inventory already up-to-date (Total: ${store.inventory.length})`);
        }
    }

    console.log("\nCatalogue expansion completed successfully!");
    await mongoose.disconnect();
}

run().catch(err => {
    console.error("Failed to add products:", err);
    process.exit(1);
});
