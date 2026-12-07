import mongoose from "mongoose";
import Order from "../models/order.js";
import Product from "../models/product.js";
import InstallationBooking from "../models/installationBooking.js";
import Pincode from "../models/pincode.js";
import Coupon from "../models/coupon.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";
import { createNotificationRecord } from "./notificationController.js";
import { validateAndComputeCoupon } from "./couponController.js";

/**
 * @desc    Get all orders with rich filtering & pagination
 * @route   GET /api/admin/orders
 * @access  Private (Admin)
 */
export const getAllOrders = async (req, res, next) => {
  try {
    const {
      search,
      orderStatus,
      paymentStatus,
      paymentMethod,
      startDate,
      endDate,
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    let filter = {};

    // Search by Order Number or Shipping Phone/Name
    if (search && search.trim() !== "") {
      const regex = { $regex: search.trim(), $options: "i" };
      filter.$or = [
        { orderNumber: regex },
        { "shippingAddress.fullName": regex },
        { "shippingAddress.phone": regex },
      ];
    }

    if (orderStatus && orderStatus !== "all") {
      filter.orderStatus = orderStatus;
    }

    if (paymentStatus && paymentStatus !== "all") {
      filter["offlinePayment.status"] = paymentStatus;
    }

    if (paymentMethod && paymentMethod !== "all") {
      filter["offlinePayment.method"] = paymentMethod;
    }

    // Date range filtering
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) {
        filter.createdAt.$gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const skip = (Number(page) - 1) * Number(limit);
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [orders, totalCount] = await Promise.all([
      Order.find(filter)
        .populate("customer", "name email phone")
        .sort(sort)
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Order.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, "Orders retrieved successfully", {
      orders,
      pagination: {
        total: totalCount,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(totalCount / Number(limit)) || 1,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get detailed order by ID or orderNumber
 * @route   GET /api/orders/:id or /api/admin/orders/:id
 * @access  Private (Customer or Admin)
 */
export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let order = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      order = await Order.findById(id).populate(
        "customer",
        "name email phone status createdAt"
      );
    }

    if (!order) {
      order = await Order.findOne({ orderNumber: id.toUpperCase() }).populate(
        "customer",
        "name email phone status createdAt"
      );
    }

    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    // Customer can only view their own orders
    if (req.user && req.user.role === "customer") {
      const orderCustomerId = order.customer?._id || order.customer;
      if (orderCustomerId.toString() !== req.user._id.toString()) {
        return sendError(res, 403, "Access denied to this order.");
      }
    }

    return sendSuccess(res, 200, "Order details retrieved", { order });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update order fulfillment / delivery status
 * @route   PATCH /api/admin/orders/:id/status
 * @access  Private (Admin)
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderStatus, cancellationReason } = req.body;

    const allowedStatuses = [
      "pending",
      "confirmed",
      "processing",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ];

    if (!orderStatus || !allowedStatuses.includes(orderStatus)) {
      return sendError(res, 400, "Valid order status is required.");
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    order.orderStatus = orderStatus;

    if (orderStatus === "cancelled") {
      order.cancelledAt = new Date();
      if (cancellationReason) {
        order.cancellationReason = cancellationReason.trim();
      }
    } else {
      order.cancelledAt = null;
      order.cancellationReason = "";
    }

    await order.save();
    await order.populate("customer", "name email phone");

    await createNotificationRecord({
      user: order.customer?._id || order.customer,
      title: `Order ${order.orderNumber}: ${orderStatus.replace(/_/g, " ")}`,
      message: `Your order ${order.orderNumber} status has been updated to ${orderStatus.replace(/_/g, " ")}.`,
      type: "order",
      link: `/track?type=order&id=${order.orderNumber}`,
    });

    return sendSuccess(res, 200, `Order status updated to ${orderStatus}`, {
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update offline payment record (Offline Payment verification box)
 * @route   PATCH /api/admin/orders/:id/payment
 * @access  Private (Admin)
 */
export const updatePaymentRecord = async (req, res, next) => {
  try {
    const { method, status, amountReceived, notes } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    if (method) {
      const allowedMethods = ["cash_on_delivery", "direct_transfer", "cheque"];
      if (!allowedMethods.includes(method)) {
        return sendError(res, 400, "Invalid offline payment method.");
      }
      order.offlinePayment.method = method;
    }

    if (amountReceived !== undefined) {
      const numAmount = Math.max(0, Number(amountReceived));
      order.offlinePayment.amountReceived = numAmount;

      // Auto-adjust status if amount received covers total
      if (numAmount >= order.totalAmount) {
        order.offlinePayment.status = "paid";
      } else if (numAmount > 0 && (!status || status === "unpaid")) {
        order.offlinePayment.status = "partially_paid";
      }
    }

    if (status) {
      const allowedStatus = ["unpaid", "partially_paid", "paid"];
      if (!allowedStatus.includes(status)) {
        return sendError(res, 400, "Invalid payment status.");
      }
      order.offlinePayment.status = status;
    }

    if (notes !== undefined) {
      order.offlinePayment.notes = notes.trim();
    }

    // Set receivedAt timestamp if not previously stamped
    if (order.offlinePayment.status === "paid" || order.offlinePayment.amountReceived > 0) {
      if (!order.offlinePayment.receivedAt) {
        order.offlinePayment.receivedAt = new Date();
      }
    } else {
      order.offlinePayment.receivedAt = null;
    }

    await order.save();
    await order.populate("customer", "name email phone");

    await createNotificationRecord({
      user: order.customer?._id || order.customer,
      title: `Payment Updated: ${order.orderNumber}`,
      message: `Payment status for order ${order.orderNumber} is now ${String(
        order.offlinePayment?.status || "updated"
      ).replace(/_/g, " ")}.`,
      type: "order",
      link: `/track?type=order&id=${order.orderNumber}`,
    });

    return sendSuccess(res, 200, "Offline payment record updated successfully", {
      order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Cancel an order
 * @route   POST /api/admin/orders/:id/cancel
 * @access  Private (Admin)
 */
export const cancelOrder = async (req, res, next) => {
  try {
    const { reason } = req.body;

    const order = await Order.findById(req.params.id);
    if (!order) {
      return sendError(res, 404, "Order not found.");
    }

    if (order.orderStatus === "delivered") {
      return sendError(res, 400, "Delivered orders cannot be cancelled.");
    }

    order.orderStatus = "cancelled";
    order.cancelledAt = new Date();
    order.cancellationReason = reason?.trim() || "Cancelled by Administrator";

    await order.save();
    await order.populate("customer", "name email phone");

    await createNotificationRecord({
      user: order.customer?._id || order.customer,
      title: `Order ${order.orderNumber}: cancelled`,
      message: `Your order ${order.orderNumber} has been cancelled.`,
      type: "order",
      link: `/track?type=order&id=${order.orderNumber}`,
    });

    return sendSuccess(res, 200, "Order cancelled successfully", { order });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new customer order
 * @route   POST /api/orders
 * @access  Private (Customer & Admin)
 */
export const createOrder = async (req, res, next) => {
  try {
    const {
      items,
      shippingAddress,
      offlinePayment,
      subtotal,
      shippingFee,
      installationTotal,
      discount,
      couponCode,
      totalAmount,
      expectedDeliveryDate,
      notes,
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return sendError(res, 400, "An order must contain at least one item.");
    }

    if (
      !shippingAddress ||
      !shippingAddress.fullName ||
      !shippingAddress.phone ||
      !shippingAddress.street ||
      !shippingAddress.city ||
      !shippingAddress.pinCode
    ) {
      return sendError(res, 400, "Complete shipping address is required.");
    }

    // 1. Revalidate delivery & installation pincode against MongoDB
    const cleanPin = String(shippingAddress.pinCode || "").trim();
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      return sendError(res, 400, "Please enter a valid 6-digit Indian PIN code.");
    }

    const pincodeRecord = await Pincode.findOne({
      pincode: cleanPin,
      isActive: true,
      deliveryAvailable: true,
    }).lean();

    if (!pincodeRecord) {
      return sendError(
        res,
        400,
        `Delivery is currently not available for PIN code ${cleanPin}.`
      );
    }

    const hasInstallationRequest = items.some((it) => Boolean(it.includeInstallation));
    if (hasInstallationRequest && !pincodeRecord.installationAvailable) {
      return sendError(
        res,
        400,
        `Installation service is currently unavailable for PIN code ${cleanPin}.`
      );
    }

    let defaultProduct = null;
    const sanitizedItems = [];

    for (const item of items) {
      let productId = item.product || item.productId;
      const isValid = productId && mongoose.Types.ObjectId.isValid(productId);

      if (!isValid) {
        if (!defaultProduct) {
          defaultProduct = await Product.findOne().select("_id name");
        }
        productId = defaultProduct ? defaultProduct._id : new mongoose.Types.ObjectId();
      }

      sanitizedItems.push({
        product: productId,
        variantId: item.variantId || item.sku || "",
        sku: item.sku || "BI-SKU",
        name: item.name || "Interior Product",
        image: item.image || "",
        price: Number(item.price || 0),
        quantity: Math.max(1, Number(item.quantity || 1)),
        subtotal: Number(item.subtotal || (item.price * item.quantity)),
      });
    }

    const computedSubtotal = sanitizedItems.reduce((acc, it) => acc + Number(it.subtotal || 0), 0);
    const serverSubtotal = computedSubtotal > 0 ? computedSubtotal : Number(subtotal || 0);
    const serverShippingFee = Math.max(0, Number(shippingFee || 0));
    const serverInstallationTotal = Math.max(0, Number(installationTotal || 0));

    // 2. Revalidate coupon against MongoDB & atomically increment usage count
    let verifiedDiscount = 0;
    let verifiedCouponCode = "";
    let verifiedCouponDetails = {
      code: "",
      discountType: "",
      discountValue: 0,
      discountAmount: 0,
    };

    const rawCoupon = String(couponCode || "").trim().toUpperCase();
    if (rawCoupon) {
      const couponCheck = await validateAndComputeCoupon(rawCoupon, serverSubtotal);
      if (!couponCheck.valid) {
        return sendError(res, couponCheck.statusCode || 400, couponCheck.message);
      }

      // Atomic usage limit enforcement
      const usageFilter =
        couponCheck.coupon.usageLimit !== null
          ? { _id: couponCheck.coupon._id, usedCount: { $lt: couponCheck.coupon.usageLimit } }
          : { _id: couponCheck.coupon._id };

      const incremented = await Coupon.findOneAndUpdate(
        usageFilter,
        { $inc: { usedCount: 1 } },
        { returnDocument: "after" }
      );

      if (!incremented) {
        return sendError(
          res,
          400,
          `Coupon "${rawCoupon}" has reached its maximum usage limit.`
        );
      }

      verifiedDiscount = couponCheck.discountAmount;
      verifiedCouponCode = couponCheck.coupon.code;
      verifiedCouponDetails = {
        code: couponCheck.coupon.code,
        discountType: couponCheck.coupon.discountType,
        discountValue: couponCheck.coupon.discountValue,
        discountAmount: couponCheck.discountAmount,
      };
    }

    const serverTotalAmount = Math.max(
      0,
      serverSubtotal + serverShippingFee + serverInstallationTotal - verifiedDiscount
    );

    const timestamp = Date.now().toString().slice(-6);
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const orderNumber = `BI-ORD-${timestamp}-${randomSuffix}`;

    const order = new Order({
      orderNumber,
      customer: req.user._id,
      items: sanitizedItems,
      shippingAddress: {
        fullName: shippingAddress.fullName.trim(),
        phone: shippingAddress.phone.trim(),
        street: shippingAddress.street.trim(),
        landmark: shippingAddress.landmark ? shippingAddress.landmark.trim() : "",
        city: shippingAddress.city.trim(),
        state: shippingAddress.state ? shippingAddress.state.trim() : pincodeRecord.state,
        pinCode: cleanPin,
      },
      orderStatus: "pending",
      offlinePayment: {
        method: offlinePayment?.method || "cash_on_delivery",
        status: "unpaid",
        amountReceived: 0,
        notes: offlinePayment?.notes || "Offline payment pending collection upon delivery.",
      },
      subtotal: serverSubtotal,
      shippingFee: serverShippingFee,
      installationTotal: serverInstallationTotal,
      discount: verifiedDiscount,
      couponCode: verifiedCouponCode,
      couponDetails: verifiedCouponDetails,
      deliveryPincode: cleanPin,
      totalAmount: serverTotalAmount,
      expectedDeliveryDate:
        expectedDeliveryDate ||
        (pincodeRecord.estimatedDays ? `Within ${pincodeRecord.estimatedDays}` : "Within 4-7 business days"),
      notes: notes || "",
    });

    await order.save();
    await order.populate("customer", "name email phone");

    // Automatically create linked Installation bookings for items with installation selected
    const installationItems = items.filter((it) => it.includeInstallation);
    for (const instItem of installationItems) {
      try {
        const insTimestamp = Date.now().toString().slice(-6);
        const insSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
        const bookingNumber = `BI-INS-${insTimestamp}-${insSuffix}`;

        let prefDate = new Date();
        prefDate.setDate(prefDate.getDate() + 5);

        await InstallationBooking.create({
          bookingNumber,
          customer: req.user._id,
          order: order._id,
          serviceType: `Certified Assembly & Installation for ${instItem.name}`,
          preferredDate: prefDate,
          timeSlot: "10:00 AM - 02:00 PM",
          address: {
            street: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state || "",
            pinCode: shippingAddress.pinCode,
          },
          notes: `Created automatically with order ${order.orderNumber}`,
          status: "requested",
        });
      } catch (insErr) {
        console.error("Auto installation creation error:", insErr);
      }
    }

    await createNotificationRecord({
      user: req.user._id,
      title: `Order Placed: ${order.orderNumber}`,
      message: `Your order ${order.orderNumber} has been placed and is currently pending confirmation.`,
      type: "order",
      link: `/track?type=order&id=${order.orderNumber}`,
    });

    return sendSuccess(res, 201, "Order placed successfully", { order });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get orders for the logged-in customer
 * @route   GET /api/orders/my-orders
 * @access  Private (Customer & Admin)
 */
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .populate("customer", "name email phone")
      .lean();

    return sendSuccess(res, 200, "Customer orders retrieved successfully", { orders });
  } catch (error) {
    next(error);
  }
};

export default {
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  updatePaymentRecord,
  cancelOrder,
  createOrder,
  getMyOrders,
};
