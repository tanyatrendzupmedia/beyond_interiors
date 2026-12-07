import CartWishlist from "../models/cartWishlist.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

const buildCartItemKey = (item) => {
  if (item?.id && String(item.id).trim()) return String(item.id).trim();
  const prodId = String(item?.productId || item?._id || "").trim();
  const variantKey = String(item?.sku || item?.color || "default").trim();
  return `${prodId}-${variantKey}`;
};

const sanitizeCartItem = (item) => {
  if (!item || (!item.productId && !item._id) || !item.name) return null;
  const productId = String(item.productId || item._id).trim();
  const id = buildCartItemKey({ ...item, productId });
  const price = Math.max(0, Number(item.price) || 0);
  const mrp = Math.max(price, Number(item.mrp) || Math.round(price * 1.18));
  const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));

  return {
    id,
    productId,
    name: String(item.name).trim(),
    slug: String(item.slug || productId).trim(),
    category:
      typeof item.category === "object"
        ? String(item.category?.name || "Furniture")
        : String(item.category || "Furniture"),
    image: String(item.image || ""),
    sku: String(item.sku || "BI-ARCH-01").trim(),
    color: String(item.color || "Standard").trim(),
    size: String(item.size || "Standard").trim(),
    material: String(item.material || "Premium Finish").trim(),
    price,
    mrp,
    quantity,
    includeInstallation: Boolean(item.includeInstallation),
    installationFee: Math.max(0, Number(item.installationFee ?? 2500)),
  };
};

const sanitizeWishlistItem = (item) => {
  if (!item || (!item._id && !item.id) || !item.name) return null;
  const prodId = String(item._id || item.id).trim();
  return {
    _id: prodId,
    id: prodId,
    name: String(item.name).trim(),
    slug: String(item.slug || prodId).trim(),
    description: String(item.description || ""),
    category: item.category || "Furniture",
    basePrice: Math.max(0, Number(item.basePrice) || 0),
    images: Array.isArray(item.images) ? item.images.map(String) : [],
    variants: Array.isArray(item.variants) ? item.variants : [],
    inStock: item.inStock !== undefined ? Boolean(item.inStock) : true,
  };
};

export const mergeCartArrays = (existingItems = [], guestItems = []) => {
  const merged = existingItems.map((it) => sanitizeCartItem(it)).filter(Boolean);
  const indexById = new Map(merged.map((it, idx) => [it.id, idx]));

  for (const rawGuest of guestItems) {
    const guestItem = sanitizeCartItem(rawGuest);
    if (!guestItem) continue;

    if (indexById.has(guestItem.id)) {
      const idx = indexById.get(guestItem.id);
      merged[idx] = {
        ...merged[idx],
        quantity: merged[idx].quantity + guestItem.quantity,
        includeInstallation:
          merged[idx].includeInstallation || guestItem.includeInstallation,
      };
    } else {
      merged.unshift(guestItem);
      // Rebuild index map after unshift
      indexById.clear();
      merged.forEach((it, idx) => indexById.set(it.id, idx));
    }
  }

  return merged;
};

export const mergeWishlistArrays = (existingItems = [], guestItems = []) => {
  const merged = existingItems.map((it) => sanitizeWishlistItem(it)).filter(Boolean);
  const seenIds = new Set(merged.map((it) => it._id));

  for (const rawGuest of guestItems) {
    const guestItem = sanitizeWishlistItem(rawGuest);
    if (!guestItem || seenIds.has(guestItem._id)) continue;
    seenIds.add(guestItem._id);
    merged.unshift(guestItem);
  }

  return merged;
};

/**
 * @desc    Get authenticated user's cart & wishlist from MongoDB
 * @route   GET /api/cart-wishlist
 * @access  Private
 */
export const getMyCartWishlist = async (req, res, next) => {
  try {
    const doc = await CartWishlist.findOne({ user: req.user._id }).lean();
    return sendSuccess(res, 200, "Cart and wishlist retrieved", {
      cartItems: doc?.cartItems || [],
      wishlistItems: doc?.wishlistItems || [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Replace/sync authenticated user's cart & wishlist in MongoDB
 * @route   PUT /api/cart-wishlist
 * @access  Private
 */
export const syncMyCartWishlist = async (req, res, next) => {
  try {
    const rawCart = Array.isArray(req.body?.cartItems) ? req.body.cartItems : [];
    const rawWishlist = Array.isArray(req.body?.wishlistItems)
      ? req.body.wishlistItems
      : [];

    const cartItems = rawCart.map(sanitizeCartItem).filter(Boolean);
    const wishlistItems = rawWishlist.map(sanitizeWishlistItem).filter(Boolean);

    const updated = await CartWishlist.findOneAndUpdate(
      { user: req.user._id },
      { $set: { cartItems, wishlistItems } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return sendSuccess(res, 200, "Cart and wishlist synchronized", {
      cartItems: updated.cartItems || [],
      wishlistItems: updated.wishlistItems || [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Merge guest cart & wishlist into authenticated user's MongoDB record on login
 * @route   POST /api/cart-wishlist/merge
 * @access  Private
 */
export const mergeGuestCartWishlist = async (req, res, next) => {
  try {
    const guestCartItems = Array.isArray(req.body?.guestCartItems)
      ? req.body.guestCartItems
      : [];
    const guestWishlistItems = Array.isArray(req.body?.guestWishlistItems)
      ? req.body.guestWishlistItems
      : [];

    const existing = await CartWishlist.findOne({ user: req.user._id }).lean();

    const mergedCart = mergeCartArrays(existing?.cartItems || [], guestCartItems);
    const mergedWishlist = mergeWishlistArrays(
      existing?.wishlistItems || [],
      guestWishlistItems
    );

    const updated = await CartWishlist.findOneAndUpdate(
      { user: req.user._id },
      { $set: { cartItems: mergedCart, wishlistItems: mergedWishlist } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return sendSuccess(res, 200, "Guest cart and wishlist merged", {
      cartItems: updated.cartItems || [],
      wishlistItems: updated.wishlistItems || [],
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear authenticated user's cart in MongoDB
 * @route   DELETE /api/cart-wishlist/cart
 * @access  Private
 */
export const clearMyCart = async (req, res, next) => {
  try {
    const updated = await CartWishlist.findOneAndUpdate(
      { user: req.user._id },
      { $set: { cartItems: [] } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean();

    return sendSuccess(res, 200, "Cart cleared", {
      cartItems: updated.cartItems || [],
      wishlistItems: updated.wishlistItems || [],
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getMyCartWishlist,
  syncMyCartWishlist,
  mergeGuestCartWishlist,
  clearMyCart,
};
