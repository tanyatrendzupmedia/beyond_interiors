import express from "express";
import {
  validateCoupon,
  getAllCoupons,
  createCoupon,
  updateCoupon,
  toggleCouponStatus,
  deleteCoupon,
} from "../controllers/couponController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public coupon validation
router.post("/validate", validateCoupon);

// Admin CRUD routes
router.use(protect, authorize("admin"));
router.route("/").get(getAllCoupons).post(createCoupon);
router.route("/:id").put(updateCoupon).delete(deleteCoupon);
router.patch("/:id/status", toggleCouponStatus);

export default router;
