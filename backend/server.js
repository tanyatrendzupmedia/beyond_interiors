import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from backend folder or current working directory
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config(); // fallback

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import connectDB from "./config/db.js";
import healthRoutes from "./routes/healthRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import productRoutes from "./routes/productRoutes.js";
import customerRoutes from "./routes/customerRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import installationRoutes from "./routes/installationRoutes.js";
import bannerRoutes from "./routes/bannerRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import cartWishlistRoutes from "./routes/cartWishlistRoutes.js";
import pincodeRoutes from "./routes/pincodeRoutes.js";
import couponRoutes from "./routes/couponRoutes.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy headers on Vercel
app.set("trust proxy", 1);

// Establish initial connection in non-serverless standalone mode
if (!process.env.VERCEL) {
  connectDB().catch((err) => {
    console.error("Initial MongoDB connection error:", err.message);
  });
}

// CORS Configuration with credentials enabled for HTTP-only cookies
const allowedOrigins = [
  ...(process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",").map((origin) => origin.trim())
    : []),
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : null,
  "http://localhost:5173",
  "http://localhost:3000",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /\.vercel\.app$/.test(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Standard Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static Uploads Folder (bundled product uploads + serverless /tmp uploads)
app.use("/uploads", express.static(path.resolve(__dirname, "uploads")));
if (process.env.VERCEL) {
  app.use("/uploads", express.static("/tmp/uploads"));
}

// Ensure MongoDB connection is active before handling API requests (crucial for serverless cold starts)
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
});

// Base Routes
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to BEYOND INTERIORS API",
    healthCheck: "/api/health",
  });
});

app.get("/api", (req, res) => {
  res.json({
    success: true,
    message: "Welcome to BEYOND INTERIORS API",
    healthCheck: "/api/health",
  });
});

// Public Storefront APIs
app.use("/api/public", publicRoutes);
app.use("/api", publicRoutes);

// API Routes
app.use("/api/ai", aiRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/cart-wishlist", cartWishlistRoutes);
app.use("/api/pincodes", pincodeRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/admin/pincodes", pincodeRoutes);
app.use("/api/admin/coupons", couponRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/installations", installationRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin/dashboard", dashboardRoutes);
app.use("/api/admin/products", productRoutes);
app.use("/api/admin/customers", customerRoutes);
app.use("/api/admin/orders", orderRoutes);
app.use("/api/admin/banners", bannerRoutes);
app.use("/api/admin", installationRoutes);
app.use("/api/admin", categoryRoutes);
app.use("/api/admin", authRoutes);

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

if (!process.env.VERCEL) {
  const server = app.listen(PORT, () => {
    console.log(
      `Server is running in ${process.env.NODE_ENV || "development"} mode on port: ${PORT}`
    );
  });

  // Handle unhandled promise rejections
  process.on("unhandledRejection", (err) => {
    console.error("Unhandled Rejection:", err.message);
    server.close(() => process.exit(1));
  });
}

export default app;
