/**
 * Review & Ratings Service
 * Synchronized with backend Review model (backend/models/review.js) and /api/reviews endpoints.
 * Allows customers to view product reviews and submit verified reviews.
 */
import axiosClient from "../api/axiosClient.js";

const STORAGE_KEY = "beyond_interiors_reviews_v1";

const loadFromStorage = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error("Failed to load reviews from storage", e);
    return [];
  }
};

const saveToStorage = (reviews) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reviews));
  } catch (e) {
    console.error("Failed to save reviews to storage", e);
  }
};

export const reviewService = {
  /**
   * Fetch all reviews or reviews filtered by productId / productName from backend
   */
  async getReviews(productId = null, productName = null) {
    try {
      const params = {};
      if (productId) params.productId = productId;
      else if (productName) params.productName = productName;

      const res = await axiosClient.get("/public/reviews", { params });
      const backendReviews = res?.data?.reviews || res?.reviews;
      if (Array.isArray(backendReviews)) {
        if (!productId && !productName) {
          saveToStorage(backendReviews);
        }
        return backendReviews;
      }
    } catch (err) {
      console.warn("Backend reviews unreachable, reading cache:", err?.message || err);
    }

    const all = loadFromStorage();
    if (!productId && !productName) return all;
    return all.filter(
      (r) =>
        (productId && r.product?._id === productId) ||
        (productName && r.product?.name?.toLowerCase() === productName.toLowerCase())
    );
  },

  /**
   * Fetch reviews submitted by the currently logged-in customer
   */
  async getCustomerReviews(customerIdentifier = null) {
    try {
      const res = await axiosClient.get("/reviews/my-reviews");
      const backendReviews = res?.data?.reviews || res?.reviews;
      if (Array.isArray(backendReviews)) {
        saveToStorage(backendReviews);
        return backendReviews;
      }
    } catch (err) {
      console.warn("Backend customer reviews fallback to cache:", err?.message || err);
    }

    const all = loadFromStorage();
    if (!customerIdentifier) return all;
    return all.filter(
      (r) => r.customer?.email?.toLowerCase() === customerIdentifier.toLowerCase()
    );
  },

  /**
   * Check whether a customer can review a given product from an order:
   * Rule: Must be delivered, and must not have an existing review for this product + order.
   */
  async canReviewProduct(order, productId) {
    if (!order || order.orderStatus !== "delivered") {
      return {
        allowed: false,
        reason: "Reviews can only be submitted after the order has been delivered.",
      };
    }

    const all = await this.getCustomerReviews();
    const existing = all.find(
      (r) =>
        (r.orderNumber === order.orderNumber || r.order === order.orderNumber) &&
        (r.product?._id === productId || r.product?.id === productId)
    );

    if (existing) {
      return {
        allowed: false,
        reason: "You have already reviewed this product for this order.",
      };
    }

    return { allowed: true };
  },

  /**
   * Check whether an installation can be reviewed:
   * Rule: Must be 'completed'.
   */
  async canReviewInstallation(installation) {
    if (!installation || installation.status !== "completed") {
      return {
        allowed: false,
        reason: "Installation review is available once the service is completed on site.",
      };
    }

    const all = await this.getCustomerReviews();
    const existing = all.find((r) => r.installation === installation.bookingNumber);
    if (existing) {
      return {
        allowed: false,
        reason: "You have already submitted an installation review for this booking.",
      };
    }

    return { allowed: true };
  },

  /**
   * Submit a new review to backend MongoDB
   */
  async submitReview(payload) {
    const requestBody = {
      productId: payload.productId || payload.product?._id || null,
      productName: payload.productName || payload.product?.name || "",
      productImage: payload.productImage || payload.product?.image || "",
      orderNumber: payload.orderNumber || payload.order || null,
      installation: payload.installation || null,
      author: payload.author || payload.customer?.name || "Verified Client",
      customer: payload.customer,
      city: payload.city || "India",
      rating: Number(payload.rating) || 5,
      title: payload.title || "Verified Client Review",
      comment: payload.comment || "",
      reviewType: payload.reviewType || "product",
      images: payload.images || [],
    };

    const res = await axiosClient.post("/public/reviews", requestBody);
    const created = res?.data?.review || res?.review;

    if (created) {
      const all = loadFromStorage();
      saveToStorage([created, ...all]);
      return created;
    }

    throw new Error(res?.message || "Failed to submit review.");
  },
};

export default reviewService;
