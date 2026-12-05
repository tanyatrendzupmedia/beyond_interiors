import Notification from "../models/notification.js";
import Order from "../models/order.js";
import InstallationBooking from "../models/installationBooking.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";

/**
 * Helper to create a real DB notification for a customer.
 */
export const createNotificationRecord = async ({
  user,
  title,
  message,
  type = "info",
  link = "",
}) => {
  if (!user || !title || !message) return null;
  try {
    return await Notification.create({
      user,
      title,
      message,
      type,
      link,
      read: false,
    });
  } catch (err) {
    console.error("Failed to create notification record:", err.message);
    return null;
  }
};

/**
 * @desc    Get authenticated user's notifications from MongoDB
 * @route   GET /api/notifications
 * @access  Private
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    let notifications = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    // If user has no stored notifications yet, derive initial entries from their real DB orders/installations
    if (notifications.length === 0) {
      const [recentOrders, recentBookings] = await Promise.all([
        Order.find({ customer: req.user._id })
          .sort({ createdAt: -1 })
          .limit(3)
          .select("orderNumber orderStatus createdAt")
          .lean(),
        InstallationBooking.find({ customer: req.user._id })
          .sort({ createdAt: -1 })
          .limit(3)
          .select("bookingNumber serviceType status createdAt")
          .lean(),
      ]);

      const seedDocs = [
        ...recentOrders.map((ord) => ({
          user: req.user._id,
          title: `Order ${ord.orderNumber}: ${String(ord.orderStatus || "pending").replace(/_/g, " ")}`,
          message: `Your order ${ord.orderNumber} is currently ${String(ord.orderStatus || "pending").replace(/_/g, " ")}.`,
          type: "order",
          link: `/track?type=order&id=${ord.orderNumber}`,
          read: false,
        })),
        ...recentBookings.map((ins) => ({
          user: req.user._id,
          title: `Installation ${ins.bookingNumber}: ${String(ins.status || "requested").replace(/_/g, " ")}`,
          message: `${ins.serviceType} booking (${ins.bookingNumber}) status is ${String(ins.status || "requested").replace(/_/g, " ")}.`,
          type: "installation",
          link: `/track?type=installation&id=${ins.bookingNumber}`,
          read: false,
        })),
      ];

      if (seedDocs.length > 0) {
        await Notification.insertMany(seedDocs);
        notifications = await Notification.find({ user: req.user._id })
          .sort({ createdAt: -1 })
          .limit(30)
          .lean();
      }
    }

    return sendSuccess(res, 200, "Notifications retrieved successfully", {
      notifications,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a single notification as read (ownership enforced)
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
export const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { read: true },
      { new: true }
    ).lean();

    if (!notification) {
      return sendError(res, 404, "Notification not found.");
    }

    return sendSuccess(res, 200, "Notification marked as read", { notification });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark all notifications for the current user as read
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
export const markAllNotificationsRead = async (req, res, next) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, read: false },
      { read: true }
    );

    return sendSuccess(res, 200, "All notifications marked as read");
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Clear all notifications for the current user
 * @route   DELETE /api/notifications
 * @access  Private
 */
export const clearMyNotifications = async (req, res, next) => {
  try {
    await Notification.deleteMany({ user: req.user._id });
    return sendSuccess(res, 200, "Notifications cleared");
  } catch (error) {
    next(error);
  }
};

export default {
  createNotificationRecord,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  clearMyNotifications,
};
