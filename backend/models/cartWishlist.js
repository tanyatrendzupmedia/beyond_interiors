import mongoose from "mongoose";

const cartItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    productId: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, default: "", trim: true },
    category: { type: String, default: "Furniture", trim: true },
    image: { type: String, default: "" },
    sku: { type: String, default: "BI-ARCH-01", trim: true },
    color: { type: String, default: "Standard", trim: true },
    size: { type: String, default: "Standard", trim: true },
    material: { type: String, default: "Premium Finish", trim: true },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, default: 0, min: 0 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    includeInstallation: { type: Boolean, default: false },
    installationFee: { type: Number, default: 2500, min: 0 },
  },
  { _id: false }
);

const wishlistItemSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true, trim: true },
    id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, default: "", trim: true },
    description: { type: String, default: "" },
    category: { type: mongoose.Schema.Types.Mixed, default: "Furniture" },
    basePrice: { type: Number, default: 0, min: 0 },
    images: { type: [String], default: [] },
    variants: { type: [mongoose.Schema.Types.Mixed], default: [] },
    inStock: { type: Boolean, default: true },
  },
  { _id: false }
);

const cartWishlistSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      unique: true,
      index: true,
    },
    cartItems: {
      type: [cartItemSchema],
      default: [],
    },
    wishlistItems: {
      type: [wishlistItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const CartWishlist = mongoose.model("CartWishlist", cartWishlistSchema);

export default CartWishlist;
