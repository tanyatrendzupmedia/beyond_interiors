import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Review from "../models/review.js";
import User from "../models/user.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

/**
 * Format review document consistently for frontend consumption
 */
const formatReviewResponse = (r) => ({
  _id: r._id,
  id: r._id,
  product: r.product
    ? {
        _id: r.product._id || r.product,
        name: r.product.name || r.productSnapshot?.name || "Interior Piece",
        image: r.product.images?.[0] || r.productSnapshot?.image || "",
        slug: r.product.slug || "",
      }
    : {
        _id: null,
        name: r.productSnapshot?.name || "Interior Piece",
        image: r.productSnapshot?.image || "",
      },
  order: r.orderNumber || null,
  orderNumber: r.orderNumber || null,
  installation: r.installation || null,
  customer: {
    _id: r.customer?._id || r.customer || null,
    name: r.customer?.name || r.customerName || "Verified Buyer",
    email: r.customer?.email || r.customerEmail || "",
  },
  author: r.customer?.name || r.customerName || "Verified Buyer",
  city: r.city || "India",
  rating: r.rating,
  title: r.title,
  comment: r.comment,
  reviewType: r.reviewType || "product",
  verifiedPurchase: Boolean(r.verifiedPurchase),
  verified: Boolean(r.verifiedPurchase),
  images: r.images || [],
  likes: r.likes || 0,
  date: new Date(r.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }),
  createdAt: r.createdAt,
});

/**
 * @desc    Get public reviews (optionally filtered by productId or rating)
 * @route   GET /api/public/reviews  |  GET /api/reviews
 * @access  Public
 */
export const getReviews = async (req, res, next) => {
  try {
    const { productId, productName, rating } = req.query;
    const filter = {};

    if (productId && mongoose.Types.ObjectId.isValid(productId)) {
      filter.product = productId;
    } else if (productName && productName.trim()) {
      filter["productSnapshot.name"] = {
        $regex: new RegExp(`^${productName.trim()}$`, "i"),
      };
    }

    if (rating && rating !== "all") {
      filter.rating = Number(rating);
    }

    const reviews = await Review.find(filter)
      .populate("product", "name images slug")
      .populate("customer", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, 200, "Reviews retrieved successfully", {
      reviews: reviews.map(formatReviewResponse),
      total: reviews.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get reviews submitted by the currently logged-in customer
 * @route   GET /api/reviews/my-reviews
 * @access  Private (Customer)
 */
export const getMyReviews = async (req, res, next) => {
  try {
    const orConditions = [{ customer: req.user._id }];
    if (req.user.email) {
      orConditions.push({ customerEmail: req.user.email.toLowerCase() });
    }

    const reviews = await Review.find({ $or: orConditions })
      .populate("product", "name images slug")
      .populate("customer", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, 200, "Customer reviews retrieved successfully", {
      reviews: reviews.map(formatReviewResponse),
      total: reviews.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Submit a new review (authenticated customer or public buyer)
 * @route   POST /api/public/reviews  |  POST /api/reviews
 * @access  Public / Private
 */
export const createReview = async (req, res, next) => {
  try {
    const {
      product,
      productId,
      productName,
      productImage,
      order,
      orderNumber,
      installation,
      customer,
      author,
      city,
      rating,
      title,
      comment,
      reviewType,
      images,
    } = req.body;

    const resolvedTitle = title?.trim();
    const resolvedComment = comment?.trim();
    const resolvedRating = Number(rating);

    if (!resolvedTitle || !resolvedComment) {
      return sendError(res, 400, "Review headline and comment are required.");
    }
    if (!resolvedRating || resolvedRating < 1 || resolvedRating > 5) {
      return sendError(res, 400, "Rating must be between 1 and 5.");
    }

    // Resolve authenticated user if token is available
    let authUser = req.user || null;
    if (!authUser) {
      let token = req.cookies?.token;
      if (!token && req.headers?.authorization?.startsWith("Bearer ")) {
        token = req.headers.authorization.split(" ")[1];
      }
      if (token) {
        try {
          const decoded = jwt.verify(token, process.env.JWT_SECRET);
          if (decoded?.id) {
            authUser = await User.findById(decoded.id).select("-password");
          }
        } catch {
          // Ignore invalid/expired token for public review
        }
      }
    }

    // Resolve product ObjectId & snapshot
    const rawProductId =
      productId || (typeof product === "object" ? product?._id : product) || null;
    const validProductId =
      rawProductId && mongoose.Types.ObjectId.isValid(rawProductId)
        ? rawProductId
        : null;

    const snapshotName =
      productName || (typeof product === "object" ? product?.name : "") || "";
    const snapshotImage =
      productImage || (typeof product === "object" ? product?.image : "") || "";

    const resolvedOrderNumber = orderNumber || order || null;

    // Duplicate check for same order + product
    if (resolvedOrderNumber && validProductId) {
      const existing = await Review.findOne({
        orderNumber: resolvedOrderNumber,
        product: validProductId,
      });
      if (existing) {
        return sendError(
          res,
          400,
          "You have already submitted a review for this product and order."
        );
      }
    }

    const reviewerName =
      authUser?.name ||
      author ||
      customer?.name ||
      "Verified Client";
    const reviewerEmail =
      authUser?.email ||
      customer?.email ||
      "";

    const review = await Review.create({
      product: validProductId,
      productSnapshot: {
        name: snapshotName,
        image: snapshotImage,
      },
      customer: authUser?._id || null,
      customerName: reviewerName.trim(),
      customerEmail: reviewerEmail.trim().toLowerCase(),
      city: city?.trim() || "India",
      orderNumber: resolvedOrderNumber,
      installation: installation || null,
      rating: resolvedRating,
      title: resolvedTitle,
      comment: resolvedComment,
      reviewType: reviewType || "product",
      verifiedPurchase: Boolean(authUser || resolvedOrderNumber),
      images: Array.isArray(images) ? images : [],
    });

    const populated = await Review.findById(review._id)
      .populate("product", "name images slug")
      .populate("customer", "name email")
      .lean();

    return sendSuccess(res, 201, "Review published successfully!", {
      review: formatReviewResponse(populated),
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getReviews,
  getMyReviews,
  createReview,
};
