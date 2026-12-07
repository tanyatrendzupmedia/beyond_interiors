import express from "express";
import {
  getAllProducts,
  getProductById,
} from "../controllers/productController.js";
import {
  getAllCategories,
  getAllSubcategories,
} from "../controllers/categoryController.js";
import { getAllBanners } from "../controllers/bannerController.js";
import { getReviews, createReview } from "../controllers/reviewController.js";
import {
  getPublicInstallationServices,
  trackOrderByNumber,
  trackInstallationByNumber,
  bookPublicInstallation,
  submitCustomerSupportTicket,
} from "../controllers/publicTrackingController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public storefront endpoints (no admin auth required)
router.get("/products", getAllProducts);
router.get("/products/:id", getProductById);
router.get("/categories", getAllCategories);
router.get("/subcategories", getAllSubcategories);
router.get("/banners", getAllBanners);

// Public Product & Client Reviews
router.get("/reviews", getReviews);
router.post("/reviews", createReview);

// Installation Services & Booking
router.get("/installations/services", getPublicInstallationServices);
router.post("/installations/book", protect, bookPublicInstallation);

// Live Order & Installation Tracking
router.get("/tracking/order/:orderNumber", trackOrderByNumber);
router.get("/tracking/installation/:bookingNumber", trackInstallationByNumber);

// Customer Concierge & Support Tickets
router.post("/support/ticket", submitCustomerSupportTicket);

export default router;
