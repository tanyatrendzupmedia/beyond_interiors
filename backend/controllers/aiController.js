import jwt from "jsonwebtoken";
import User from "../models/user.js";
import Product from "../models/product.js";
import Category from "../models/category.js";
import Subcategory from "../models/subcategory.js";
import Order from "../models/order.js";
import InstallationBooking from "../models/installationBooking.js";
import { INSTALLATION_SERVICES } from "./publicTrackingController.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";
import {
  AiServiceError,
  analyzeUserQuery,
  generateGroundedResponse,
} from "../services/aiService.js";

const MAX_MESSAGE_LENGTH = 800;
const MAX_HISTORY_ITEMS = 10;
const MAX_PRODUCT_RESULTS = 6;

const escapeRegex = (str = "") => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Optionally resolves authenticated user from HTTP-only cookie or Bearer token.
 * Returns null for guests without throwing so public product queries remain accessible.
 */
const resolveOptionalUser = async (req) => {
  try {
    let token = null;
    if (req.cookies && req.cookies.token) {
      token = req.cookies.token;
    } else if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token || !process.env.JWT_SECRET) {
      return null;
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id) return null;

    const user = await User.findById(decoded.id).select("-password").lean();
    if (!user || !user.isActive || user.status === "blocked") {
      return null;
    }

    return user;
  } catch {
    return null;
  }
};

const sanitizeHistory = (rawHistory) => {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(
      (item) =>
        item &&
        (item.role === "user" || item.role === "assistant") &&
        typeof item.content === "string" &&
        item.content.trim().length > 0
    )
    .slice(-MAX_HISTORY_ITEMS)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, MAX_MESSAGE_LENGTH),
    }));
};

const mapProductForClient = (product) => ({
  _id: product._id,
  name: product.name,
  slug: product.slug,
  description: product.description,
  images: product.images || [],
  basePrice: product.basePrice,
  totalStock: product.totalStock,
  category: product.category?.name || "",
  subcategory: product.subcategory?.name || "",
  variants: (product.variants || []).slice(0, 6).map((v) => ({
    _id: v._id,
    sku: v.sku,
    color: v.color,
    size: v.size,
    material: v.material,
    price: v.price,
    mrp: v.mrp,
    stockQuantity: v.stockQuantity,
  })),
});

const findMatchingProducts = async (filters, categories, subcategories) => {
  const baseQuery = { isActive: true };
  const andConditions = [];

  if (filters.category) {
    const catRegex = new RegExp(escapeRegex(filters.category), "i");
    const matchedCat = categories.find((c) => catRegex.test(c.name));
    if (matchedCat) {
      andConditions.push({ category: matchedCat._id });
    }
  }

  if (filters.subcategory) {
    const subRegex = new RegExp(escapeRegex(filters.subcategory), "i");
    const matchedSub = subcategories.find((s) => subRegex.test(s.name));
    if (matchedSub) {
      andConditions.push({ subcategory: matchedSub._id });
    }
  }

  if (filters.minBudget !== null || filters.maxBudget !== null) {
    const priceMatch = {};
    if (filters.minBudget !== null) priceMatch.$gte = filters.minBudget;
    if (filters.maxBudget !== null) priceMatch.$lte = filters.maxBudget;
    andConditions.push({
      $or: [{ "variants.price": priceMatch }, { basePrice: priceMatch }],
    });
  }

  if (filters.color) {
    const colorRegex = new RegExp(escapeRegex(filters.color), "i");
    andConditions.push({
      $or: [
        { "variants.color": colorRegex },
        { name: colorRegex },
        { description: colorRegex },
      ],
    });
  }

  if (filters.material) {
    const matRegex = new RegExp(escapeRegex(filters.material), "i");
    andConditions.push({
      $or: [
        { "variants.material": matRegex },
        { name: matRegex },
        { description: matRegex },
      ],
    });
  }

  if (filters.size) {
    const sizeRegex = new RegExp(escapeRegex(filters.size), "i");
    andConditions.push({
      $or: [{ "variants.size": sizeRegex }, { name: sizeRegex }, { description: sizeRegex }],
    });
  }

  const textTerms = [
    ...(filters.productNames || []),
    ...(filters.keywords || []),
    ...(filters.room ? [filters.room] : []),
    ...(filters.style ? [filters.style] : []),
  ].filter(Boolean);

  if (textTerms.length > 0) {
    const termOrs = textTerms.map((term) => {
      const rx = new RegExp(escapeRegex(term), "i");
      return {
        $or: [
          { name: rx },
          { description: rx },
          { "variants.color": rx },
          { "variants.material": rx },
        ],
      };
    });
    andConditions.push({ $or: termOrs });
  }

  const strictQuery =
    andConditions.length > 0 ? { ...baseQuery, $and: andConditions } : baseQuery;

  let products = await Product.find(strictQuery)
    .populate("category", "name slug")
    .populate("subcategory", "name slug")
    .sort({ isFeatured: -1, totalStock: -1, createdAt: -1 })
    .limit(MAX_PRODUCT_RESULTS)
    .lean();

  let exactMatch = true;

  // Broader fallback if strict multi-filter search returned nothing
  if (products.length === 0 && andConditions.length > 1) {
    const fallbackOr = [];
    if (filters.category) {
      const catRegex = new RegExp(escapeRegex(filters.category), "i");
      const matchedCat = categories.find((c) => catRegex.test(c.name));
      if (matchedCat) fallbackOr.push({ category: matchedCat._id });
    }
    for (const term of textTerms.slice(0, 4)) {
      const rx = new RegExp(escapeRegex(term), "i");
      fallbackOr.push({ name: rx }, { description: rx });
    }

    if (fallbackOr.length > 0) {
      products = await Product.find({ isActive: true, $or: fallbackOr })
        .populate("category", "name slug")
        .populate("subcategory", "name slug")
        .sort({ isFeatured: -1, totalStock: -1 })
        .limit(MAX_PRODUCT_RESULTS)
        .lean();
      if (products.length > 0) {
        exactMatch = false;
      }
    }
  }

  return {
    exactMatch,
    products: products.map(mapProductForClient),
  };
};

/**
 * @desc    Handle BEYOND AI chat message
 * @route   POST /api/ai/chat
 * @access  Public (guest product queries) / Authenticated (order & installation tracking)
 */
export const handleAiChat = async (req, res, next) => {
  try {
    const rawMessage = req.body?.message;
    if (typeof rawMessage !== "string" || !rawMessage.trim()) {
      return sendError(res, 400, "Please enter a message for BEYOND AI.");
    }

    const message = rawMessage.trim();
    if (message.length > MAX_MESSAGE_LENGTH) {
      return sendError(
        res,
        400,
        `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`
      );
    }

    const history = sanitizeHistory(req.body?.history);
    const user = await resolveOptionalUser(req);

    // Fetch active categories & subcategories for NLU grounding
    const [categories, subcategories] = await Promise.all([
      Category.find({ isActive: true }).select("_id name slug").lean(),
      Subcategory.find({ isActive: true }).select("_id name slug category").lean(),
    ]);

    // Step 1: Gemini NLU extraction
    const analysis = await analyzeUserQuery({
      message,
      history,
      categories,
      subcategories,
    });

    const dbContext = {
      isAuthenticated: Boolean(user),
      customerName: user?.name || null,
      authRequired: false,
      availableCategories: categories.map((c) => c.name),
      products: [],
      exactProductMatch: true,
      orders: [],
      installations: [],
      installationServices: [],
    };

    let clientProducts = [];
    let clientOrders = [];
    let clientInstallations = [];

    // Step 2: Retrieve verified MongoDB records based on intent
    if (
      analysis.intent === "product_search" ||
      analysis.intent === "product_detail_compare" ||
      analysis.intent === "room_design"
    ) {
      const { exactMatch, products } = await findMatchingProducts(
        analysis.filters,
        categories,
        subcategories
      );
      dbContext.exactProductMatch = exactMatch;
      dbContext.products = products.map((p) => ({
        name: p.name,
        category: p.category,
        subcategory: p.subcategory,
        basePrice: p.basePrice,
        totalStock: p.totalStock,
        description: p.description?.slice(0, 200),
        variants: p.variants.map((v) => ({
          color: v.color,
          size: v.size,
          material: v.material,
          price: v.price,
          stockQuantity: v.stockQuantity,
        })),
      }));
      clientProducts = products;
    } else if (analysis.intent === "order_tracking") {
      if (!user) {
        dbContext.authRequired = true;
      } else {
        const orderQuery = { customer: user._id };
        if (analysis.orderNumber) {
          orderQuery.orderNumber = analysis.orderNumber.toUpperCase();
        }
        const orders = await Order.find(orderQuery)
          .sort({ createdAt: -1 })
          .limit(5)
          .select("orderNumber orderStatus totalAmount offlinePayment items createdAt")
          .lean();

        dbContext.orders = orders;
        clientOrders = orders.map((o) => ({
          orderNumber: o.orderNumber,
          orderStatus: o.orderStatus,
          totalAmount: o.totalAmount,
          paymentStatus: o.offlinePayment?.status || "unpaid",
          itemCount: o.items?.length || 0,
          createdAt: o.createdAt,
        }));
      }
    } else if (analysis.intent === "installation_query") {
      dbContext.installationServices = INSTALLATION_SERVICES.map((s) => ({
        title: s.title,
        category: s.category,
        startingPrice: s.startingPrice,
        durationHours: s.durationHours,
      }));

      if (analysis.isPersonalBookingQuery || analysis.bookingNumber) {
        if (!user) {
          dbContext.authRequired = true;
        } else {
          const bookingQuery = { customer: user._id };
          if (analysis.bookingNumber) {
            bookingQuery.bookingNumber = analysis.bookingNumber.toUpperCase();
          }
          const bookings = await InstallationBooking.find(bookingQuery)
            .sort({ createdAt: -1 })
            .limit(5)
            .populate("assignedProfessional", "name specialization")
            .populate("order", "orderNumber orderStatus")
            .select(
              "bookingNumber serviceType status preferredDate timeSlot assignedProfessional order createdAt"
            )
            .lean();

          dbContext.installations = bookings;
          clientInstallations = bookings;
        }
      }
    }

    // Step 3: Grounded Gemini response
    const aiResponse = await generateGroundedResponse({
      message,
      history,
      analysis,
      dbContext,
    });

    return sendSuccess(res, 200, "BEYOND AI response generated", {
      reply: aiResponse.reply,
      intent: analysis.intent,
      products: clientProducts,
      orders: clientOrders,
      installations: clientInstallations,
      suggestedFollowUps: aiResponse.suggestedFollowUps,
      authRequired: dbContext.authRequired,
    });
  } catch (error) {
    if (error instanceof AiServiceError) {
      return sendError(res, error.statusCode, error.message, error.code);
    }
    next(error);
  }
};

export default {
  handleAiChat,
};
