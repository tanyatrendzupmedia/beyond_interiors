import express from "express";
import {
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  updatePaymentRecord,
  cancelOrder,
  createOrder,
  getMyOrders,
} from "../controllers/orderController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Customer-accessible routes (Protected)
router.post("/", protect, createOrder);
router.get("/my-orders", protect, getMyOrders);
router.get("/:id", protect, getOrderById);
router.post("/:id/cancel", protect, cancelOrder);

// Admin-only management routes
router.get("/", protect, authorize("admin"), getAllOrders);
router.patch("/:id/status", protect, authorize("admin"), updateOrderStatus);
router.patch("/:id/payment", protect, authorize("admin"), updatePaymentRecord);

export default router;
