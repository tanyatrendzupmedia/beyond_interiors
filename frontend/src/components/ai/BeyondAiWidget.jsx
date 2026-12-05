import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router";
import {
  Sparkles,
  X,
  Send,
  Trash2,
  RotateCcw,
  ShoppingBag,
  Check,
  Package,
  Wrench,
  AlertCircle,
  LogIn,
  ArrowUpRight,
} from "lucide-react";
import { sendAiMessage } from "../../api/aiApi.js";
import { useCart } from "../../context/CartWishlistContext.jsx";
import BeyondAIButton from "./BeyondAIButton.jsx";

const SUGGESTED_PROMPTS = [
  "Living room ke liye velvet sofa under ₹50,000",
  "Suggest warm lighting for a modern bedroom",
  "Show me wooden flooring or fluted wall panels",
  "Track my recent order & installation status",
];

const INITIAL_MESSAGE = {
  id: "welcome",
  role: "assistant",
  content:
    "Namaste! I'm BEYOND AI, your personal interior design & shopping concierge. Ask me in English or Hinglish about furniture, lighting, curtains, room styling, budgets, or your orders.",
  products: [],
  orders: [],
  installations: [],
  suggestedFollowUps: SUGGESTED_PROMPTS,
  authRequired: false,
};

const formatINR = (amount) => {
  if (typeof amount !== "number" || Number.isNaN(amount)) return "₹0";
  return `₹${amount.toLocaleString("en-IN")}`;
};

const BeyondAiWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [addedProductId, setAddedProductId] = useState(null);

  const { addToCart } = useCart();
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

  const buildHistoryPayload = (msgList) =>
    msgList
      .filter((m) => m.id !== "welcome" && !m.isError)
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

  const handleSend = async (overrideText = null, skipAppendUser = false) => {
    const trimmed = (overrideText !== null ? overrideText : input).trim();
    if (!trimmed || isLoading) return;

    setErrorState(null);

    let updatedMessages = messages;
    if (!skipAppendUser) {
      const userMsg = {
        id: `user-${Date.now()}`,
        role: "user",
        content: trimmed,
      };
      updatedMessages = [...messages, userMsg];
      setMessages(updatedMessages);
      if (overrideText === null) setInput("");
    }

    setIsLoading(true);
    try {
      const historyPayload = buildHistoryPayload(
        skipAppendUser ? messages : updatedMessages.slice(0, -1)
      );
      const res = await sendAiMessage(trimmed, historyPayload);
      const data = res?.data || {};

      const assistantMsg = {
        id: `ai-${Date.now()}`,
        role: "assistant",
        content: data.reply || "Here is what I found for you.",
        products: Array.isArray(data.products) ? data.products : [],
        orders: Array.isArray(data.orders) ? data.orders : [],
        installations: Array.isArray(data.installations) ? data.installations : [],
        suggestedFollowUps: Array.isArray(data.suggestedFollowUps)
          ? data.suggestedFollowUps
          : [],
        authRequired: Boolean(data.authRequired),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorState({
        message:
          err?.message || "Something went wrong while reaching BEYOND AI.",
        failedText: trimmed,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = () => {
    if (!errorState?.failedText) return;
    handleSend(errorState.failedText, true);
  };

  const handleClearChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setErrorState(null);
    setInput("");
  };

  const handleAddProductToCart = (product) => {
    const defaultVariant =
      product.variants && product.variants.length > 0 ? product.variants[0] : null;
    addToCart(product, defaultVariant, 1, false);
    setAddedProductId(product._id);
    setTimeout(() => {
      setAddedProductId((curr) => (curr === product._id ? null : curr));
    }, 1800);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && <BeyondAIButton onClick={() => setIsOpen(true)} />}

      {/* Responsive Chat Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="BEYOND AI Shopping Assistant"
          className="fixed inset-0 sm:inset-auto sm:bottom-5 sm:right-5 z-10000 w-full sm:w-[420px] sm:max-w-[calc(100vw-2rem)] h-full sm:h-[610px] sm:max-h-[calc(100vh-3rem)] bg-white sm:rounded-2xl shadow-2xl border border-stone-200 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#A73D4D] text-white px-4 py-3.5 flex items-center justify-between shrink-0 border-b border-[#D4C26B]/40">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#F7F2D7] text-[#A73D4D] flex items-center justify-center shrink-0 shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-heading text-base font-bold leading-tight tracking-wide">
                  BEYOND AI
                </h2>
                <p className="text-[11px] text-[#F7F2D7]/90">
                  Interior Design &amp; Shopping Concierge
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClearChat}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close BEYOND AI"
                aria-label="Close BEYOND AI"
                className="p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FDFCF8]">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isLastAssistant = !isUser && idx === messages.length - 1;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                      isUser
                        ? "bg-[#A73D4D] text-white rounded-br-sm shadow-sm"
                        : "bg-white text-stone-800 border border-stone-200 rounded-bl-sm shadow-xs"
                    }`}
                  >
                    {msg.content}
                  </div>

                  {/* Auth Prompt for Private Tracking */}
                  {!isUser && msg.authRequired && (
                    <Link
                      to="/login"
                      onClick={() => setIsOpen(false)}
                      className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F7F2D7] text-[#A73D4D] border border-[#D4C26B] text-xs font-semibold hover:bg-[#efe6ba] transition"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      Sign in to view your orders &amp; bookings
                    </Link>
                  )}

                  {/* Order Status Cards */}
                  {!isUser && msg.orders && msg.orders.length > 0 && (
                    <div className="mt-2.5 w-full space-y-2">
                      {msg.orders.map((ord) => (
                        <div
                          key={ord.orderNumber}
                          className="p-3 rounded-xl bg-white border border-stone-200 shadow-xs text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-semibold text-stone-900">
                            <span className="inline-flex items-center gap-1.5">
                              <Package className="w-3.5 h-3.5 text-[#A73D4D]" />
                              {ord.orderNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#F7F2D7] text-[#A73D4D] border border-[#D4C26B]/60 capitalize">
                              {String(ord.orderStatus || "").replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-stone-600">
                            <span>{ord.itemCount} item(s)</span>
                            <span className="font-semibold text-stone-900">
                              {formatINR(ord.totalAmount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Installation Booking Cards */}
                  {!isUser && msg.installations && msg.installations.length > 0 && (
                    <div className="mt-2.5 w-full space-y-2">
                      {msg.installations.map((ins) => (
                        <div
                          key={ins.bookingNumber}
                          className="p-3 rounded-xl bg-white border border-stone-200 shadow-xs text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-semibold text-stone-900">
                            <span className="inline-flex items-center gap-1.5">
                              <Wrench className="w-3.5 h-3.5 text-[#A73D4D]" />
                              {ins.bookingNumber}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-[#F7F2D7] text-[#A73D4D] border border-[#D4C26B]/60 capitalize">
                              {String(ins.status || "").replace(/_/g, " ")}
                            </span>
                          </div>
                          <p className="text-stone-700 font-medium">{ins.serviceType}</p>
                          <p className="text-stone-500">
                            {ins.preferredDate
                              ? new Date(ins.preferredDate).toLocaleDateString("en-IN")
                              : ""}{" "}
                            {ins.timeSlot ? `• ${ins.timeSlot}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Product Recommendation Cards */}
                  {!isUser && msg.products && msg.products.length > 0 && (
                    <div className="mt-2.5 w-full space-y-2.5">
                      {msg.products.map((product) => {
                        const firstVariant = product.variants?.[0];
                        const displayPrice =
                          firstVariant?.price ?? product.basePrice ?? 0;
                        const inStock = (product.totalStock ?? 0) > 0;
                        const isAdded = addedProductId === product._id;

                        return (
                          <div
                            key={product._id}
                            className="flex gap-3 p-2.5 rounded-xl bg-white border border-stone-200 hover:border-[#D4C26B] transition shadow-xs"
                          >
                            <Link
                              to={`/products/${product._id}`}
                              onClick={() => setIsOpen(false)}
                              className="w-18 h-18 rounded-lg bg-stone-100 overflow-hidden shrink-0 border border-stone-100"
                            >
                              <img
                                src={product.images?.[0] || ""}
                                alt={product.name}
                                className="w-full h-full object-cover"
                              />
                            </Link>

                            <div className="flex-1 min-w-0 flex flex-col justify-between">
                              <div>
                                {product.category && (
                                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#A73D4D]">
                                    {product.category}
                                  </span>
                                )}
                                <Link
                                  to={`/products/${product._id}`}
                                  onClick={() => setIsOpen(false)}
                                  className="block text-xs font-bold text-stone-900 hover:text-[#A73D4D] truncate"
                                >
                                  {product.name}
                                </Link>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <span className="text-xs font-bold text-stone-900">
                                    {formatINR(displayPrice)}
                                  </span>
                                  <span
                                    className={`text-[10px] font-medium ${
                                      inStock ? "text-emerald-700" : "text-rose-600"
                                    }`}
                                  >
                                    {inStock ? "In Stock" : "Out of Stock"}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 mt-2">
                                <button
                                  type="button"
                                  disabled={!inStock}
                                  onClick={() => handleAddProductToCart(product)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                    isAdded
                                      ? "bg-emerald-600 text-white"
                                      : "bg-[#A73D4D] text-white hover:bg-[#8e3341]"
                                  }`}
                                >
                                  {isAdded ? (
                                    <>
                                      <Check className="w-3 h-3" />
                                      Added
                                    </>
                                  ) : (
                                    <>
                                      <ShoppingBag className="w-3 h-3" />
                                      Add to Cart
                                    </>
                                  )}
                                </button>
                                <Link
                                  to={`/products/${product._id}`}
                                  onClick={() => setIsOpen(false)}
                                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 transition"
                                >
                                  View
                                  <ArrowUpRight className="w-3 h-3" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Suggested Follow-up Chips */}
                  {isLastAssistant &&
                    !isLoading &&
                    msg.suggestedFollowUps &&
                    msg.suggestedFollowUps.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.suggestedFollowUps.map((promptText) => (
                          <button
                            key={promptText}
                            type="button"
                            onClick={() => handleSend(promptText)}
                            className="text-left text-[11px] px-2.5 py-1.5 rounded-full bg-[#F7F2D7] text-stone-800 border border-[#D4C26B]/70 hover:bg-[#efe6ba] transition cursor-pointer"
                          >
                            {promptText}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              );
            })}

            {/* Typing / Loading Indicator */}
            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A73D4D] animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A73D4D] animate-bounce [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#A73D4D] animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}

            {/* Error State with Retry */}
            {errorState && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorState.message}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-white border-t border-stone-200 shrink-0">
            <div className="flex items-center gap-2 bg-stone-100 rounded-xl px-3 py-1.5 border border-stone-200 focus-within:border-[#A73D4D] focus-within:bg-white transition">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask in English or Hinglish..."
                maxLength={800}
                disabled={isLoading}
                className="flex-1 bg-transparent text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none py-1.5"
              />
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!input.trim() || isLoading}
                aria-label="Send message"
                className="p-2 rounded-lg bg-[#A73D4D] text-white hover:bg-[#8e3341] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default BeyondAiWidget;
