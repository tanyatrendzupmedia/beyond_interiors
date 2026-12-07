import express from "express";
import {
  checkPincodeAvailability,
  getAllPincodes,
  createPincode,
  updatePincode,
  togglePincodeStatus,
  deletePincode,
} from "../controllers/pincodeController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public pincode check
router.get("/check/:pincode", checkPincodeAvailability);

// Admin CRUD routes
router.use(protect, authorize("admin"));
router.route("/").get(getAllPincodes).post(createPincode);
router.route("/:id").put(updatePincode).delete(deletePincode);
router.patch("/:id/status", togglePincodeStatus);

export default router;
