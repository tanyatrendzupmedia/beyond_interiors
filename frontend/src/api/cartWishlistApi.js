import axiosClient from "./axiosClient.js";

export const cartWishlistApi = {
  async getCartWishlist() {
    const res = await axiosClient.get("/cart-wishlist");
    return res?.data || { cartItems: [], wishlistItems: [] };
  },

  async syncCartWishlist(cartItems, wishlistItems) {
    const res = await axiosClient.put("/cart-wishlist", {
      cartItems,
      wishlistItems,
    });
    return res?.data || { cartItems, wishlistItems };
  },

  async mergeCartWishlist(guestCartItems, guestWishlistItems) {
    const res = await axiosClient.post("/cart-wishlist/merge", {
      guestCartItems,
      guestWishlistItems,
    });
    return res?.data || { cartItems: [], wishlistItems: [] };
  },

  async clearServerCart() {
    const res = await axiosClient.delete("/cart-wishlist/cart");
    return res?.data || { cartItems: [], wishlistItems: [] };
  },
};

export default cartWishlistApi;
