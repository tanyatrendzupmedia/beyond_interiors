import React, { useState } from "react";
import { Link } from "react-router";
import {
  Bell,
  Truck,
  Wrench,
  Info,
  Sparkles,
  CheckCheck,
  Trash2,
  ExternalLink,
  ArrowLeft,
  Filter,
} from "lucide-react";
import { useNotifications } from "../../context/NotificationContext.jsx";

const NotificationsPage = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotifications } =
    useNotifications();
  const [filterType, setFilterType] = useState("all"); // 'all' | 'unread' | 'order' | 'installation'

  const filteredNotifications = notifications.filter((item) => {
    if (filterType === "unread") return !item.read;
    if (filterType === "order") return item.type === "order";
    if (filterType === "installation") return item.type === "installation";
    return true;
  });

  const getIcon = (type) => {
    switch (type) {
      case "installation":
        return <Wrench className="w-4 h-4 text-amber-700" />;
      case "order":
        return <Truck className="w-4 h-4 text-[#A73D4D]" />;
      case "promo":
        return <Sparkles className="w-4 h-4 text-emerald-600" />;
      default:
        return <Info className="w-4 h-4 text-stone-500" />;
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] pb-16 font-sans">
      {/* Mobile-Friendly Full Page Header */}
      <div className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3.5 sm:py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/account"
              className="p-2 -ml-2 rounded-full hover:bg-stone-100 text-stone-700 transition-colors"
              aria-label="Back to account"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-lg sm:text-2xl font-bold text-stone-900">
                  Notifications
                </h1>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#A73D4D] text-white font-bold">
                    {unreadCount} NEW
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 hidden sm:block">
                Stay updated with your orders, turnkey installations, and bespoke interior alerts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5 text-[#A73D4D]" />
                <span className="hidden sm:inline">Mark all read</span>
                <span className="sm:hidden">Read all</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                onClick={clearNotifications}
                className="p-2 rounded-full hover:bg-rose-50 text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
                title="Clear all notifications"
                aria-label="Clear all notifications"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Tabs (Horizontal scrollable on mobile) */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
          {[
            { id: "all", label: "All Alerts", count: notifications.length },
            { id: "unread", label: "Unread", count: unreadCount },
            {
              id: "order",
              label: "Orders",
              count: notifications.filter((n) => n.type === "order").length,
            },
            {
              id: "installation",
              label: "Installations",
              count: notifications.filter((n) => n.type === "installation").length,
            },
          ].map((tab) => {
            const isActive = filterType === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilterType(tab.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-stone-900 text-white shadow-xs"
                    : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span
                    className={`ml-1.5 text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                      isActive ? "bg-white/20 text-white" : "bg-stone-200 text-stone-700"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Area: Responsive Full-Page on Mobile */}
      <main className="max-w-4xl mx-auto px-0 sm:px-6 pt-0 sm:pt-6">
        <div className="bg-white sm:rounded-3xl border-y sm:border border-stone-200 shadow-xs divide-y divide-stone-100 overflow-hidden">
          {filteredNotifications.length === 0 ? (
            <div className="py-24 text-center px-4 space-y-3">
              <div className="w-14 h-14 rounded-full bg-stone-50 border border-stone-200 flex items-center justify-center mx-auto text-stone-300">
                <Bell className="w-7 h-7" />
              </div>
              <h3 className="font-serif font-bold text-stone-900 text-base">
                No Notifications Found
              </h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                {filterType === "unread"
                  ? "You have marked all notifications as read."
                  : "You're all caught up! Updates regarding orders and installation services will appear here."}
              </p>
              <Link
                to="/products"
                className="inline-block mt-2 px-5 py-2 rounded-full bg-stone-900 hover:bg-[#A73D4D] text-white text-xs font-semibold transition-colors shadow-xs"
              >
                Explore Products
              </Link>
            </div>
          ) : (
            filteredNotifications.map((item) => (
              <article
                key={item.id}
                onClick={() => markAsRead(item.id)}
                className={`p-4 sm:p-5 flex items-start gap-3 sm:gap-4 transition-colors cursor-pointer ${
                  item.read ? "bg-white hover:bg-stone-50/80" : "bg-amber-50/40 hover:bg-amber-50/70"
                }`}
              >
                {/* Status Indicator Icon */}
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-white border border-stone-200 shadow-2xs flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(item.type)}
                </div>

                {/* Details Content */}
                <div className="flex-1 min-w-0 space-y-1 sm:space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h2 className="font-serif font-bold text-stone-900 text-sm sm:text-base">
                        {item.title}
                      </h2>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-[#A73D4D] shrink-0" />
                      )}
                    </div>
                    <time className="text-[11px] font-mono text-stone-400 shrink-0">
                      {item.timestamp}
                    </time>
                  </div>

                  <p className="text-stone-600 text-xs sm:text-sm leading-relaxed">
                    {item.message}
                  </p>

                  {item.link && (
                    <div className="pt-1">
                      <Link
                        to={item.link}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#A73D4D] hover:underline"
                      >
                        <span>View Details</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
      </main>
    </div>
  );
};

export default NotificationsPage;
