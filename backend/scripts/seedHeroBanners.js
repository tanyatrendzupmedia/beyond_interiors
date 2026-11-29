import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

import Banner from "../models/banner.js";

const HERO_BANNERS = [
  {
    title: "The Lounge Edit",
    subtitle: "Sculptural comfort and architectural craftsmanship tailored for modern living.",
    imageUrl: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1920&q=85",
    linkUrl: "/products?category=furniture",
    displayOrder: 1,
    isActive: true,
  },
  {
    title: "Bespoke Living Sanctuaries",
    subtitle: "Harmonious silhouettes and tactile materials designed for enduring elegance.",
    imageUrl: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1920&q=85",
    linkUrl: "/products",
    displayOrder: 2,
    isActive: true,
  },
  {
    title: "Artisan Dining Series",
    subtitle: "Handcrafted tables, organic ceramics, and lighting crafted for timeless gatherings.",
    imageUrl: "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=1920&q=85",
    linkUrl: "/products?category=furniture",
    displayOrder: 3,
    isActive: true,
  },
];

const seedHeroBanners = async () => {
  try {
    const { MONGO_URI } = process.env;
    if (!MONGO_URI) {
      console.error("Error: MONGO_URI is missing.");
      process.exit(1);
    }

    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB.");

    for (const item of HERO_BANNERS) {
      const existing = await Banner.findOne({ title: item.title });
      if (!existing) {
        await Banner.create(item);
        console.log(`Created banner: ${item.title}`);
      } else {
        console.log(`Banner already exists: ${item.title}`);
      }
    }

    const allBanners = await Banner.find().sort({ displayOrder: 1 });
    console.log(`Total banners now in DB: ${allBanners.length}`);
    allBanners.forEach((b) => {
      console.log(`- [Order ${b.displayOrder}] "${b.title}" (Active: ${b.isActive})`);
    });

    process.exit(0);
  } catch (err) {
    console.error("Error seeding hero banners:", err);
    process.exit(1);
  }
};

seedHeroBanners();
