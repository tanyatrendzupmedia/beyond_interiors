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
};

export default notificationService;
