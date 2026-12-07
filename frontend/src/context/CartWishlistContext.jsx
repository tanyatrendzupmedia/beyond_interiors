import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "./AuthContext.jsx";
import cartWishlistApi from "../api/cartWishlistApi.js";

const CartContext = createContext();
const WishlistContext = createContext();

const GUEST_CART_STORAGE_KEY = "beyond_interiors_guest_cart";
const GUEST_WISHLIST_STORAGE_KEY = "beyond_interiors_guest_wishlist";
const LEGACY_CART_KEY = "beyond_interiors_cart";
const LEGACY_WISHLIST_KEY = "beyond_interiors_wishlist";

const readStorageArray = (key) => {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error(`Failed to read ${key} from storage`, e);
    return [];
  }
};

const writeStorageArray = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(Array.isArray(value) ? value : []));
  } catch (e) {
    console.error(`Failed to save ${key} to storage`, e);
  }
};

const clearGuestStorage = () => {
  try {
    localStorage.removeItem(GUEST_CART_STORAGE_KEY);
    localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
    localStorage.removeItem(LEGACY_CART_KEY);
    localStorage.removeItem(LEGACY_WISHLIST_KEY);
  } catch (e) {
    console.error("Failed to clear guest storage", e);
  }
};

export const CartWishlistProvider = ({ children }) => {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const currentUserId = isAuthenticated && user ? String(user._id || user.id) : null;

  const [cartItems, setCartItems] = useState(() => readStorageArray(GUEST_CART_STORAGE_KEY));
  const [wishlistItems, setWishlistItems] = useState(() =>
    readStorageArray(GUEST_WISHLIST_STORAGE_KEY)
  );

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastActionNotification, setLastActionNotification] = useState(null);

  // Synchronous refs to prevent stale-closure overwrites during compound updates (e.g. moveToCart)
  const cartRef = useRef(cartItems);
  const wishlistRef = useRef(wishlistItems);
  const activeUserIdRef = useRef(null);
  const syncScheduledRef = useRef(false);

  const setCartState = useCallback((nextOrUpdater) => {
    const next =
      typeof nextOrUpdater === "function" ? nextOrUpdater(cartRef.current) : nextOrUpdater;
    cartRef.current = next;
    setCartItems(next);
    return next;
  }, []);

  const setWishlistState = useCallback((nextOrUpdater) => {
    const next =
      typeof nextOrUpdater === "function"
        ? nextOrUpdater(wishlistRef.current)
        : nextOrUpdater;
    wishlistRef.current = next;
    setWishlistItems(next);
    return next;
  }, []);

  const persistCurrentState = useCallback(() => {
    if (activeUserIdRef.current) {
      // Authenticated user: coalesce same-tick updates into one MongoDB sync
      if (syncScheduledRef.current) return;
      syncScheduledRef.current = true;
      queueMicrotask(async () => {
        syncScheduledRef.current = false;
        const userIdAtSync = activeUserIdRef.current;
        if (!userIdAtSync) return;
        try {
          await cartWishlistApi.syncCartWishlist(cartRef.current, wishlistRef.current);
        } catch (err) {
          console.error("Failed to sync cart/wishlist to server:", err?.message || err);
        }
      });
    } else {
      // Guest user: persist independently in guest localStorage
      writeStorageArray(GUEST_CART_STORAGE_KEY, cartRef.current);
      writeStorageArray(GUEST_WISHLIST_STORAGE_KEY, wishlistRef.current);
    }
  }, []);

  // Hydrate & isolate state on auth transitions (guest <-> user A <-> user B)
  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    const handleAuthTransition = async () => {
      // Case 1: Logged in (initial mount, login, or account switch)
      if (currentUserId) {
        if (activeUserIdRef.current === currentUserId) return;

        // Clear any previous user's in-memory state immediately before loading new user
        if (activeUserIdRef.current && activeUserIdRef.current !== currentUserId) {
          setCartState([]);
          setWishlistState([]);
        }

        activeUserIdRef.current = currentUserId;

        const guestCart = readStorageArray(GUEST_CART_STORAGE_KEY);
        const guestWishlist = readStorageArray(GUEST_WISHLIST_STORAGE_KEY);

        try {
          let serverData;
          if (guestCart.length > 0 || guestWishlist.length > 0) {
            serverData = await cartWishlistApi.mergeCartWishlist(guestCart, guestWishlist);
            if (!cancelled && activeUserIdRef.current === currentUserId) {
              clearGuestStorage();
            }
          } else {
            serverData = await cartWishlistApi.getCartWishlist();
          }

          if (!cancelled && activeUserIdRef.current === currentUserId) {
            setCartState(Array.isArray(serverData?.cartItems) ? serverData.cartItems : []);
            setWishlistState(
              Array.isArray(serverData?.wishlistItems) ? serverData.wishlistItems : []
            );
          }
        } catch (err) {
          console.error("Failed to load/merge user cart & wishlist:", err?.message || err);
          if (!cancelled && err?.status === 401) {
            // Session expired: fall back cleanly to guest storage
            activeUserIdRef.current = null;
            setCartState(readStorageArray(GUEST_CART_STORAGE_KEY));
            setWishlistState(readStorageArray(GUEST_WISHLIST_STORAGE_KEY));
          }
        }
        return;
      }

      // Case 2: Logged out or guest
      if (activeUserIdRef.current !== null) {
        activeUserIdRef.current = null;
        // Clear authenticated data from state and restore only independent guest data
        setCartState(readStorageArray(GUEST_CART_STORAGE_KEY));
        setWishlistState(readStorageArray(GUEST_WISHLIST_STORAGE_KEY));
      } else {
        // Ensure guest state is synced with independent guest storage
        setCartState(readStorageArray(GUEST_CART_STORAGE_KEY));
        setWishlistState(readStorageArray(GUEST_WISHLIST_STORAGE_KEY));
      }
    };

    handleAuthTransition();

    return () => {
      cancelled = true;
    };
  }, [authLoading, currentUserId, setCartState, setWishlistState]);

  const showToast = (message, type = "success") => {
    setLastActionNotification({ message, type, id: Date.now() });
    setTimeout(() => {
      setLastActionNotification(null);
    }, 3500);
  };

  // ================= CART ACTIONS =================
  const addToCart = (
    product,
    selectedVariant = null,
    quantity = 1,
    includeInstallation = false
  ) => {
    if (!product) return;

    const variant =
      selectedVariant ||
      (product.variants && product.variants.length > 0 ? product.variants[0] : null);

    const cartItemId = variant?.sku
      ? `${product._id}-${variant.sku}`
      : `${product._id}-${variant?.color || "default"}`;

    const price = variant?.price || product.basePrice || 35000;
    const mrp = variant?.mrp || product.mrp || Math.round(price * 1.18);
    const image =
      (product.images && product.images[0]) ||
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80";

    setCartState((prevItems) => {
      const existingIndex = prevItems.findIndex((item) => item.id === cartItemId);
      if (existingIndex > -1) {
        const updated = [...prevItems];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
          includeInstallation:
            includeInstallation || updated[existingIndex].includeInstallation,
        };
        return updated;
      }

      const newItem = {
        id: cartItemId,
        productId: product._id,
        name: product.name,
        slug: product.slug || product._id,
        category: product.category?.name || product.category || "Furniture",
        image,
        sku: variant?.sku || "BI-ARCH-01",
        color: variant?.color || "Standard",
        size: variant?.size || "Standard",
        material: variant?.material || "Premium Finish",
        price,
        mrp,
        quantity: Math.max(1, quantity),
        includeInstallation,
        installationFee: 2500,
      };

      return [newItem, ...prevItems];
    });

    persistCurrentState();
    showToast(`"${product.name}" added to your cart.`);
  };

  const updateQuantity = (cartItemId, deltaOrValue) => {
    setCartState((prev) =>
      prev
        .map((item) => {
          if (item.id === cartItemId) {
            const newQty =
              typeof deltaOrValue === "number" && Math.abs(deltaOrValue) === 1
                ? item.quantity + deltaOrValue
                : Number(deltaOrValue);
            return { ...item, quantity: Math.max(1, newQty) };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
    persistCurrentState();
  };

  const toggleInstallation = (cartItemId) => {
    setCartState((prev) =>
      prev.map((item) =>
        item.id === cartItemId
          ? { ...item, includeInstallation: !item.includeInstallation }
          : item
      )
    );
    persistCurrentState();
  };

  const removeFromCart = (cartItemId) => {
    const item = cartRef.current.find((i) => i.id === cartItemId);
    setCartState((prev) => prev.filter((i) => i.id !== cartItemId));
    persistCurrentState();
    if (item) {
      showToast(`Removed "${item.name}" from shopping cart.`, "info");
    }
  };

  const clearCart = () => {
    setCartState([]);
    persistCurrentState();
    showToast("Shopping cart cleared.", "info");
  };

  // Cart Calculations
  const cartCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const installationTotal = cartItems.reduce(
    (acc, item) =>
      item.includeInstallation ? acc + item.installationFee * item.quantity : acc,
    0
  );
  const shippingThreshold = 20000;
  const shippingAmount = cartSubtotal === 0 || cartSubtotal >= shippingThreshold ? 0 : 1500;
  const taxAmount = Math.round(cartSubtotal * 0.18);
  const grandTotal = cartSubtotal + installationTotal + shippingAmount;

  // ================= WISHLIST ACTIONS =================
  const isInWishlist = (productId) => {
    return wishlistItems.some((item) => item._id === productId || item.id === productId);
  };

  const toggleWishlist = (product) => {
    if (!product) return;
    const prodId = product._id || product.id;

    if (isInWishlist(prodId)) {
      setWishlistState((prev) => prev.filter((item) => (item._id || item.id) !== prodId));
      persistCurrentState();
      showToast(`Removed "${product.name}" from your wishlist.`, "info");
    } else {
      const primaryVariant = product.variants?.[0] || {};
      const wishlistItem = {
        _id: prodId,
        id: prodId,
        name: product.name,
        slug: product.slug || prodId,
        description: product.description || "",
        category: product.category,
        basePrice: product.basePrice || primaryVariant.price || 38000,
        images: product.images || [
          "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
        ],
        variants: product.variants || [primaryVariant],
        inStock: (product.totalStock ?? 10) > 0,
      };
      setWishlistState((prev) => [wishlistItem, ...prev]);
      persistCurrentState();
      showToast(`"${product.name}" saved to your wishlist.`);
    }
  };

  const removeFromWishlist = (productId) => {
    setWishlistState((prev) => prev.filter((item) => (item._id || item.id) !== productId));
    persistCurrentState();
  };

  const moveToCart = (product) => {
    addToCart(product, product.variants?.[0], 1, false);
    removeFromWishlist(product._id || product.id);
  };

  const wishlistCount = wishlistItems.length;

  return (
    <CartContext.Provider
      value={{
        cartItems,
        cartCount,
        cartSubtotal,
        installationTotal,
        shippingAmount,
        shippingThreshold,
        taxAmount,
        grandTotal,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateQuantity,
        toggleInstallation,
        removeFromCart,
        clearCart,
        lastActionNotification,
      }}
    >
      <WishlistContext.Provider
        value={{
          wishlistItems,
          wishlistCount,
          isInWishlist,
          toggleWishlist,
          removeFromWishlist,
          moveToCart,
        }}
      >
        {children}
      </WishlistContext.Provider>
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartWishlistProvider");
  }
  return context;
};

export const useWishlist = () => {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error("useWishlist must be used within a CartWishlistProvider");
  }
  return context;
};
