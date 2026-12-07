import Coupon from "../models/coupon.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

/**
 * Shared coupon validation & discount calculation helper.
 * Used by both public /api/coupons/validate and order placement revalidation.
 */
export const validateAndComputeCoupon = async (rawCode, orderSubtotal = 0) => {
  const code = String(rawCode || "")
    .trim()
    .toUpperCase();

  if (!code) {
    return { valid: false, statusCode: 400, message: "Please enter a coupon code." };
  }

  const coupon = await Coupon.findOne({ code }).lean();
  if (!coupon) {
    return { valid: false, statusCode: 404, message: `Coupon "${code}" does not exist.` };
  }

  if (!coupon.isActive) {
    return { valid: false, statusCode: 400, message: `Coupon "${code}" is currently inactive.` };
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) <= new Date()) {
    return { valid: false, statusCode: 400, message: `Coupon "${code}" has expired.` };
  }

  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return {
      valid: false,
      statusCode: 400,
      message: `Coupon "${code}" has reached its maximum usage limit.`,
    };
  }

  const subtotal = Math.max(0, Number(orderSubtotal) || 0);
  if (subtotal < (coupon.minOrderValue || 0)) {
    return {
      valid: false,
      statusCode: 400,
      message: `Minimum order value of ₹${Number(coupon.minOrderValue).toLocaleString(
        "en-IN"
      )} is required for "${code}".`,
    };
  }

  let discountAmount = 0;
  if (coupon.discountType === "percentage") {
    discountAmount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount !== null && coupon.maxDiscount > 0) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    }
  } else {
    discountAmount = Math.min(coupon.discountValue, subtotal);
    if (coupon.maxDiscount !== null && coupon.maxDiscount > 0) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscount);
    }
  }

  discountAmount = Math.max(0, Math.min(discountAmount, subtotal));

  return {
    valid: true,
    statusCode: 200,
    coupon,
    discountAmount,
    message: `Coupon "${code}" applied! You save ₹${discountAmount.toLocaleString("en-IN")}.`,
  };
};

/**
 * @desc    Validate a coupon code against order subtotal
 * @route   POST /api/coupons/validate
 * @access  Public
 */
export const validateCoupon = async (req, res, next) => {
  try {
    const { code, subtotal } = req.body;
    const result = await validateAndComputeCoupon(code, subtotal);

    if (!result.valid) {
      return sendError(res, result.statusCode || 400, result.message);
    }

    return sendSuccess(res, 200, result.message, {
      valid: true,
      code: result.coupon.code,
      description: result.coupon.description,
      discountType: result.coupon.discountType,
      discountValue: result.coupon.discountValue,
      discountAmount: result.discountAmount,
      minOrderValue: result.coupon.minOrderValue,
      maxDiscount: result.coupon.maxDiscount,
      message: result.message,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all coupons (Admin)
 * @route   GET /api/admin/coupons
 * @access  Private (Admin)
 */
export const getAllCoupons = async (req, res, next) => {
  try {
    const { search, isActive } = req.query;
    const query = {};

    if (isActive !== undefined && isActive !== "") {
      query.isActive = isActive === "true";
    }

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ code: rx }, { description: rx }];
    }

    const coupons = await Coupon.find(query).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, 200, "Coupons retrieved successfully", { coupons });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new coupon (Admin)
 * @route   POST /api/admin/coupons
 * @access  Private (Admin)
 */
export const createCoupon = async (req, res, next) => {
  try {
    const {
      code,
      description,
      discountType,
      discountValue,
      minOrderValue,
      maxDiscount,
      usageLimit,
      expiresAt,
      isActive,
    } = req.body;

    const cleanCode = String(code || "")
      .trim()
      .toUpperCase();
    if (!cleanCode) {
      return sendError(res, 400, "Coupon code is required.");
    }

    if (!["percentage", "flat"].includes(discountType || "percentage")) {
      return sendError(res, 400, "Discount type must be 'percentage' or 'flat'.");
    }

    const valueNum = Number(discountValue);
    if (Number.isNaN(valueNum) || valueNum <= 0) {
      return sendError(res, 400, "Discount value must be greater than 0.");
    }
    if ((discountType || "percentage") === "percentage" && valueNum > 100) {
      return sendError(res, 400, "Percentage discount cannot exceed 100%.");
    }

    const existing = await Coupon.findOne({ code: cleanCode });
    if (existing) {
      return sendError(res, 409, `Coupon "${cleanCode}" already exists.`);
    }

    const coupon = await Coupon.create({
      code: cleanCode,
      description: description?.trim() || "",
      discountType: discountType || "percentage",
      discountValue: valueNum,
      minOrderValue: minOrderValue !== undefined ? Math.max(0, Number(minOrderValue) || 0) : 0,
      maxDiscount:
        maxDiscount !== undefined && maxDiscount !== null && maxDiscount !== ""
          ? Math.max(0, Number(maxDiscount))
          : null,
      usageLimit:
        usageLimit !== undefined && usageLimit !== null && usageLimit !== ""
          ? Math.max(1, Math.floor(Number(usageLimit)))
          : null,
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return sendSuccess(res, 201, "Coupon created successfully", { coupon });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a coupon (Admin)
 * @route   PUT /api/admin/coupons/:id
 * @access  Private (Admin)
 */
export const updateCoupon = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return sendError(res, 404, "Coupon not found.");
    }

    const {
      code,
      description,
      discountType,
      discountValue,
      minOrderValue,
      maxDiscount,
      usageLimit,
      expiresAt,
      isActive,
    } = req.body;

    if (code !== undefined) {
      const cleanCode = String(code).trim().toUpperCase();
      if (!cleanCode) {
        return sendError(res, 400, "Coupon code cannot be empty.");
      }
      if (cleanCode !== coupon.code) {
        const dup = await Coupon.findOne({ code: cleanCode });
        if (dup) {
          return sendError(res, 409, `Coupon "${cleanCode}" already exists.`);
        }
      }
      coupon.code = cleanCode;
    }

    if (description !== undefined) coupon.description = String(description).trim();
    if (discountType !== undefined) {
      if (!["percentage", "flat"].includes(discountType)) {
        return sendError(res, 400, "Discount type must be 'percentage' or 'flat'.");
      }
      coupon.discountType = discountType;
    }
    if (discountValue !== undefined) {
      const val = Number(discountValue);
      if (Number.isNaN(val) || val <= 0) {
        return sendError(res, 400, "Discount value must be greater than 0.");
      }
      if (coupon.discountType === "percentage" && val > 100) {
        return sendError(res, 400, "Percentage discount cannot exceed 100%.");
      }
      coupon.discountValue = val;
    }
    if (minOrderValue !== undefined) {
      coupon.minOrderValue = Math.max(0, Number(minOrderValue) || 0);
    }
    if (maxDiscount !== undefined) {
      coupon.maxDiscount =
        maxDiscount !== null && maxDiscount !== "" ? Math.max(0, Number(maxDiscount)) : null;
    }
    if (usageLimit !== undefined) {
      coupon.usageLimit =
        usageLimit !== null && usageLimit !== ""
          ? Math.max(1, Math.floor(Number(usageLimit)))
          : null;
    }
    if (expiresAt !== undefined) {
      coupon.expiresAt = expiresAt ? new Date(expiresAt) : null;
    }
    if (isActive !== undefined) {
      coupon.isActive = Boolean(isActive);
    }

    await coupon.save();
    return sendSuccess(res, 200, "Coupon updated successfully", { coupon });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Activate or deactivate a coupon (Admin)
 * @route   PATCH /api/admin/coupons/:id/status
 * @access  Private (Admin)
 */
export const toggleCouponStatus = async (req, res, next) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return sendError(res, 404, "Coupon not found.");
    }

    coupon.isActive =
      req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !coupon.isActive;
    await coupon.save();

    return sendSuccess(
      res,
      200,
      `Coupon ${coupon.code} ${coupon.isActive ? "activated" : "deactivated"}`,
      { coupon }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a coupon (Admin)
 * @route   DELETE /api/admin/coupons/:id
 * @access  Private (Admin)
 */
export const deleteCoupon = async (req, res, next) => {
  try {
    const deleted = await Coupon.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return sendError(res, 404, "Coupon not found.");
    }
    return sendSuccess(res, 200, "Coupon deleted successfully");
  } catch (error) {
    next(error);
  }
};

export default {
  validateAndComputeCoupon,
  validateCoupon,
  getAllCoupons,
  createCoupon,
  updateCoupon,
  toggleCouponStatus,
  deleteCoupon,
};
