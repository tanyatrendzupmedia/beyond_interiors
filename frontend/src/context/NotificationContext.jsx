import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useAuth } from "./AuthContext.jsx";
import notificationService from "../services/notificationService.js";

const NotificationContext = createContext();

const formatRelativeTime = (isoDate) => {
  if (!isoDate) return "";
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min${mins > 1 ? "s" : ""} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
  return new Date(isoDate).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const normalizeNotification = (item) => ({
  id: item._id || item.id,
  title: item.title,
  message: item.message,
  type: item.type || "info",
  link: item.link || "",
  read: Boolean(item.read),
  createdAt: item.createdAt,
  timestamp: item.timestamp || formatRelativeTime(item.createdAt),
});

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, user, loading: authLoading } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated || !user) {
      setNotifications([]);
      return;
    }

    try {
      setLoading(true);
      const list = await notificationService.getNotifications();
      setNotifications(list.map(normalizeNotification));
    } catch (err) {
      console.error("Failed to fetch notifications:", err?.message || err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated && user) {
      fetchNotifications();
    } else {
      setNotifications([]);
    }
  }, [authLoading, isAuthenticated, user, fetchNotifications]);

  useEffect(() => {
    const handleRefresh = () => {
      if (isAuthenticated && user) {
        fetchNotifications();
      }
    };
    window.addEventListener("beyond_notifications_updated", handleRefresh);
    return () => {
      window.removeEventListener("beyond_notifications_updated", handleRefresh);
    };
  }, [isAuthenticated, user, fetchNotifications]);

  const unreadCount = isAuthenticated
    ? notifications.filter((n) => !n.read).length
    : 0;

  const markAsRead = async (id) => {
    if (!isAuthenticated) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await notificationService.markAsRead(id);
    } catch (err) {
      console.error("Failed to mark notification as read:", err?.message || err);
    }
  };

  const markAllAsRead = async () => {
    if (!isAuthenticated) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await notificationService.markAllAsRead();
    } catch (err) {
      console.error("Failed to mark all notifications as read:", err?.message || err);
    }
  };

  const clearNotifications = async () => {
    if (!isAuthenticated) return;
    setNotifications([]);
    try {
      await notificationService.clearAll();
    } catch (err) {
      console.error("Failed to clear notifications:", err?.message || err);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        refreshNotifications: fetchNotifications,
        markAsRead,
        markAllAsRead,
        clearNotifications,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return context;
};
