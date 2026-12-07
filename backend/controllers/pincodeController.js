import Pincode from "../models/pincode.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

const PINCODE_REGEX = /^[1-9][0-9]{5}$/;

/**
 * @desc    Check delivery & installation availability for a pincode
 * @route   GET /api/pincodes/check/:pincode
 * @access  Public
 */
export const checkPincodeAvailability = async (req, res, next) => {
  try {
    const clean = String(req.params.pincode || "").trim();

    if (!PINCODE_REGEX.test(clean)) {
      return sendSuccess(res, 200, "Invalid PIN code format", {
        available: false,
        deliveryAvailable: false,
        installationAvailable: false,
        message: "Please enter a valid 6-digit Indian PIN code.",
      });
    }

    const record = await Pincode.findOne({
      pincode: clean,
      isActive: true,
      deliveryAvailable: true,
    }).lean();

    if (!record) {
      return sendSuccess(res, 200, "Pincode checked", {
        available: false,
        deliveryAvailable: false,
        installationAvailable: false,
        message: `Delivery is currently not available for PIN code ${clean}. We are rapidly expanding our delivery network across India.`,
      });
    }

    const installText = record.installationAvailable
      ? " Certified installation available."
      : " Installation service is currently unavailable in this zone.";

    return sendSuccess(res, 200, "Delivery available", {
      available: true,
      pincode: record.pincode,
      city: record.city,
      state: record.state,
      estimatedDays: record.estimatedDays,
      deliveryAvailable: record.deliveryAvailable,
      installationAvailable: record.installationAvailable,
      whiteGlove: record.whiteGlove,
      message: `Delivery available in ${record.estimatedDays} to ${record.city}, ${record.state}.${
        record.whiteGlove ? " Includes white-glove room positioning." : ""
      }${installText}`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all serviceable pincodes (Admin)
 * @route   GET /api/admin/pincodes
 * @access  Private (Admin)
 */
export const getAllPincodes = async (req, res, next) => {
  try {
    const { search, isActive } = req.query;
    const query = {};

    if (isActive !== undefined && isActive !== "") {
      query.isActive = isActive === "true";
    }

    if (search && search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      query.$or = [{ pincode: rx }, { city: rx }, { state: rx }];
    }

    const pincodes = await Pincode.find(query).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, 200, "Pincodes retrieved successfully", { pincodes });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a serviceable pincode (Admin)
 * @route   POST /api/admin/pincodes
 * @access  Private (Admin)
 */
export const createPincode = async (req, res, next) => {
  try {
    const {
      pincode,
      city,
      state,
      estimatedDays,
      deliveryAvailable,
      installationAvailable,
      whiteGlove,
      isActive,
    } = req.body;

    const clean = String(pincode || "").trim();
    if (!PINCODE_REGEX.test(clean)) {
      return sendError(res, 400, "Please enter a valid 6-digit Indian PIN code.");
    }
    if (!city?.trim() || !state?.trim()) {
      return sendError(res, 400, "City and state are required.");
    }

    const existing = await Pincode.findOne({ pincode: clean });
    if (existing) {
      return sendError(res, 409, `PIN code ${clean} already exists.`);
    }

    const created = await Pincode.create({
      pincode: clean,
      city: city.trim(),
      state: state.trim(),
      estimatedDays: estimatedDays?.trim() || "3-5 Days",
      deliveryAvailable: deliveryAvailable !== undefined ? Boolean(deliveryAvailable) : true,
      installationAvailable:
        installationAvailable !== undefined ? Boolean(installationAvailable) : true,
      whiteGlove: whiteGlove !== undefined ? Boolean(whiteGlove) : true,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    return sendSuccess(res, 201, "Pincode created successfully", { pincode: created });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a serviceable pincode (Admin)
 * @route   PUT /api/admin/pincodes/:id
 * @access  Private (Admin)
 */
export const updatePincode = async (req, res, next) => {
  try {
    const doc = await Pincode.findById(req.params.id);
    if (!doc) {
      return sendError(res, 404, "Pincode record not found.");
    }

    const {
      pincode,
      city,
      state,
      estimatedDays,
      deliveryAvailable,
      installationAvailable,
      whiteGlove,
      isActive,
    } = req.body;

    if (pincode !== undefined) {
      const clean = String(pincode).trim();
      if (!PINCODE_REGEX.test(clean)) {
        return sendError(res, 400, "Please enter a valid 6-digit Indian PIN code.");
      }
      if (clean !== doc.pincode) {
        const dup = await Pincode.findOne({ pincode: clean });
        if (dup) {
          return sendError(res, 409, `PIN code ${clean} already exists.`);
        }
      }
      doc.pincode = clean;
    }

    if (city !== undefined) doc.city = String(city).trim();
    if (state !== undefined) doc.state = String(state).trim();
    if (estimatedDays !== undefined) doc.estimatedDays = String(estimatedDays).trim();
    if (deliveryAvailable !== undefined) doc.deliveryAvailable = Boolean(deliveryAvailable);
    if (installationAvailable !== undefined) {
      doc.installationAvailable = Boolean(installationAvailable);
    }
    if (whiteGlove !== undefined) doc.whiteGlove = Boolean(whiteGlove);
    if (isActive !== undefined) doc.isActive = Boolean(isActive);

    await doc.save();
    return sendSuccess(res, 200, "Pincode updated successfully", { pincode: doc });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Activate or deactivate a pincode (Admin)
 * @route   PATCH /api/admin/pincodes/:id/status
 * @access  Private (Admin)
 */
export const togglePincodeStatus = async (req, res, next) => {
  try {
    const doc = await Pincode.findById(req.params.id);
    if (!doc) {
      return sendError(res, 404, "Pincode record not found.");
    }

    doc.isActive =
      req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !doc.isActive;
    await doc.save();

    return sendSuccess(
      res,
      200,
      `Pincode ${doc.pincode} ${doc.isActive ? "activated" : "deactivated"}`,
      { pincode: doc }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a pincode (Admin)
 * @route   DELETE /api/admin/pincodes/:id
 * @access  Private (Admin)
 */
export const deletePincode = async (req, res, next) => {
  try {
    const deleted = await Pincode.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return sendError(res, 404, "Pincode record not found.");
    }
    return sendSuccess(res, 200, "Pincode deleted successfully");
  } catch (error) {
    next(error);
  }
};

export default {
  checkPincodeAvailability,
  getAllPincodes,
  createPincode,
  updatePincode,
  togglePincodeStatus,
  deletePincode,
};
