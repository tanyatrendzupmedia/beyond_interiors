import axiosClient from "../api/axiosClient.js";

/**
 * Notification Service
 * Connects customer notifications to MongoDB via /api/notifications.
 */
export const notificationService = {
  async getNotifications() {
    const res = await axiosClient.get("/notifications");
    return res?.data?.notifications || [];
  },

  async markAsRead(id) {
    const res = await axiosClient.patch(`/notifications/${id}/read`);
    return res?.data?.notification || null;
  },

  async markAllAsRead() {
    await axiosClient.patch("/notifications/read-all");
    return true;
  },

  async clearAll() {
    await axiosClient.delete("/notifications");
    return [];
  },

  async createNotification() {
    // Notifications are persisted on the backend during order/installation actions;
    // notify listeners to refresh from MongoDB.
    window.dispatchEvent(new Event("beyond_notifications_updated"));
    return null;
  },
};

export default notificationService;
