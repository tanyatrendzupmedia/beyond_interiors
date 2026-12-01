import express from "express";
import {
  getReviews,
  getMyReviews,
  createReview,
} from "../controllers/reviewController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Protected customer reviews route
router.get("/my-reviews", protect, getMyReviews);

// Public / authenticated review listing & creation
router.route("/").get(getReviews).post(createReview);

export default router;
