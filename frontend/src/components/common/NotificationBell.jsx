import React, { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import {
  Bell,
  Truck,
  Wrench,
  Info,
  Sparkles,
  X,
  ExternalLink,
  CheckCheck,
  ChevronRight,
} from "lucide-react";
import { useNotifications } from "../../context/NotificationContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const NotificationBell = () => {
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotifications } =
    useNotifications();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Close when clicked outside on desktop
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Lock body scroll on mobile screens when notification overlay is full-page
  useEffect(() => {
    if (isOpen && window.innerWidth < 640) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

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
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={() => {
          if (!isAuthenticated) {
            navigate("/login");
            return;
          }
          setIsOpen(!isOpen);
        }}
        className="relative p-2 rounded-full hover:bg-stone-100 text-stone-600 hover:text-stone-900 transition-colors cursor-pointer"
        aria-label={isAuthenticated ? "Open notifications" : "Sign in to view notifications"}
        title={isAuthenticated ? "Notifications" : "Sign in to view notifications"}
      >
        <Bell className="w-4 h-4" />
        {isAuthenticated && unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#A73D4D] text-white text-[9px] font-bold flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Flyout Dropdown (Only shown for authenticated users) */}
      {isAuthenticated && isOpen && (
        <>
          {/* Mobile Backdrop Overlay */}
          <div
            className="fixed inset-0 z-9999 bg-stone-900/40 backdrop-blur-2xs sm:hidden"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div
            className="fixed inset-0 z-10000 bg-white flex flex-col sm:absolute sm:inset-auto sm:right-0 sm:mt-2 sm:w-96 sm:rounded-2xl sm:shadow-xl sm:border sm:border-stone-200 sm:max-h-[520px] overflow-hidden animate-in fade-in slide-in-from-bottom-2 sm:slide-in-from-top-2 duration-200"
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
          >
            {/* Header */}
            <div className="p-4 bg-[#FAF8F5] border-b border-stone-200 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#A73D4D]/10 text-[#A73D4D] flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif font-bold text-base sm:text-sm text-stone-900">
                      Notifications
                    </h3>
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#A73D4D] text-white font-bold">
                        {unreadCount} NEW
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-stone-500 font-sans hidden sm:block">
                    {unreadCount > 0 ? "You have unread updates" : "All caught up"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="inline-flex items-center gap-1 text-xs sm:text-[11px] text-[#A73D4D] hover:underline font-semibold cursor-pointer py-1 px-1.5"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}

                {/* Close Button - prominent on mobile screens */}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-full text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Notifications Scrollable List */}
            <div className="flex-1 overflow-y-auto divide-y divide-stone-100 no-scrollbar">
              {notifications.length === 0 ? (
                <div className="py-24 sm:py-16 text-center text-xs text-stone-500 px-4 space-y-2">
                  <div className="w-12 h-12 rounded-full bg-stone-100 flex items-center justify-center mx-auto text-stone-300">
                    <Bell className="w-6 h-6" />
                  </div>
                  <p className="font-semibold text-stone-800 text-sm">No Notifications</p>
                  <p className="text-stone-400 max-w-xs mx-auto">
                    You're completely up to date with your orders and services.
                  </p>
                </div>
              ) : (
                notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      markAsRead(item.id);
                      if (item.link) {
                        setIsOpen(false);
                      }
                    }}
                    className={`p-4 transition-colors flex gap-3 text-xs cursor-pointer ${item.read
                      ? "bg-white hover:bg-stone-50"
                      : "bg-amber-50/50 hover:bg-amber-50/80"
                      }`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-white border border-stone-200 shadow-2xs flex items-center justify-center shrink-0 mt-0.5">
                      {getIcon(item.type)}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-semibold text-stone-900 text-sm sm:text-xs">
                          {item.title}
                        </h4>
                        <span className="text-[10px] font-mono text-stone-400 shrink-0">
                          {item.timestamp}
                        </span>
                      </div>

                      <p className="text-stone-600 leading-relaxed text-xs sm:text-[11px]">
                        {item.message}
                      </p>

                      {item.link && (
                        <Link
                          to={item.link}
                          onClick={() => setIsOpen(false)}
                          className="inline-flex items-center gap-1 text-xs sm:text-[11px] font-semibold text-[#A73D4D] hover:underline pt-1"
                        >
                          <span>View Details</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-3.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs sm:text-[11px] shrink-0">
              <button
                onClick={clearNotifications}
                className="text-stone-400 hover:text-rose-600 font-medium cursor-pointer"
              >
                Clear All
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
