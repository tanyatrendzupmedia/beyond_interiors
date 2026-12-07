import express from "express";
import {
  getMyCartWishlist,
  syncMyCartWishlist,
  mergeGuestCartWishlist,
  clearMyCart,
} from "../controllers/cartWishlistController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.use(protect);

router.get("/", getMyCartWishlist);
router.put("/", syncMyCartWishlist);
router.post("/merge", mergeGuestCartWishlist);
router.delete("/cart", clearMyCart);

export default router;
