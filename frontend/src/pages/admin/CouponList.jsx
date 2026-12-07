import React, { useState, useEffect } from "react";
import {
  Tag,
  Plus,
  Edit2,
  Trash2,
  Search,
  CheckCircle,
  AlertCircle,
  X,
  Power,
} from "lucide-react";
import {
  getAdminCoupons,
  createAdminCoupon,
  updateAdminCoupon,
  toggleAdminCouponStatus,
  deleteAdminCoupon,
} from "../../api/couponApi.js";

const INITIAL_FORM = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  minOrderValue: 0,
  maxDiscount: "",
  usageLimit: "",
  expiresAt: "",
  isActive: true,
};

const CouponList = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [alert, setAlert] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [selectedId, setSelectedId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const fetchCoupons = async (searchQuery = search) => {
    try {
      setLoading(true);
      const res = await getAdminCoupons(
        searchQuery ? { search: searchQuery } : {}
      );
      setCoupons(res?.data?.coupons || []);
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to load coupons.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchCoupons(search);
  };

  const openCreateModal = () => {
    setModalMode("create");
    setSelectedId(null);
    setFormData(INITIAL_FORM);
    setIsModalOpen(true);
  };

  const openEditModal = (item) => {
    setModalMode("edit");
    setSelectedId(item._id);
    setFormData({
      code: item.code || "",
      description: item.description || "",
      discountType: item.discountType || "percentage",
      discountValue: item.discountValue ?? "",
      minOrderValue: item.minOrderValue ?? 0,
      maxDiscount: item.maxDiscount ?? "",
      usageLimit: item.usageLimit ?? "",
      expiresAt: item.expiresAt
        ? new Date(item.expiresAt).toISOString().slice(0, 10)
        : "",
      isActive: Boolean(item.isActive),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert(null);

    const payload = {
      code: formData.code.trim().toUpperCase(),
      description: formData.description.trim(),
      discountType: formData.discountType,
      discountValue: Number(formData.discountValue),
      minOrderValue: Number(formData.minOrderValue || 0),
      maxDiscount: formData.maxDiscount !== "" ? Number(formData.maxDiscount) : null,
      usageLimit: formData.usageLimit !== "" ? Number(formData.usageLimit) : null,
      expiresAt: formData.expiresAt || null,
      isActive: Boolean(formData.isActive),
    };

    try {
      if (modalMode === "create") {
        await createAdminCoupon(payload);
        setAlert({ type: "success", message: "Coupon created successfully." });
      } else {
        await updateAdminCoupon(selectedId, payload);
        setAlert({ type: "success", message: "Coupon updated successfully." });
      }
      setIsModalOpen(false);
      await fetchCoupons();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to save coupon.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await toggleAdminCouponStatus(item._id, !item.isActive);
      setAlert({
        type: "success",
        message: `Coupon ${item.code} ${!item.isActive ? "activated" : "deactivated"}.`,
      });
      await fetchCoupons();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to update coupon status.",
      });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete coupon ${item.code}?`)) return;
    try {
      await deleteAdminCoupon(item._id);
      setAlert({ type: "success", message: `Coupon ${item.code} deleted.` });
      await fetchCoupons();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to delete coupon.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <Tag className="w-6 h-6 text-[#A73D4D]" />
            Promotional Coupons
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Create and manage discount codes, minimum order rules, usage limits, and expiry dates.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Coupon
        </button>
      </div>

      {/* Alert */}
      {alert && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            alert.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {alert.type === "success" ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            {alert.message}
          </span>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="flex gap-2 max-w-md">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by coupon code or description..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:border-stone-900"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-50 border-b border-stone-200 text-[11px] uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4 font-semibold">Code</th>
                <th className="py-3 px-4 font-semibold">Discount</th>
                <th className="py-3 px-4 font-semibold">Min Order</th>
                <th className="py-3 px-4 font-semibold">Usage</th>
                <th className="py-3 px-4 font-semibold">Expires</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-400">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-500">
                    No coupons found. Click &ldquo;Add Coupon&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                coupons.map((item) => {
                  const isExpired =
                    item.expiresAt && new Date(item.expiresAt) <= new Date();

                  return (
                    <tr key={item._id} className="hover:bg-stone-50/60">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-stone-900">
                          {item.code}
                        </span>
                        {item.description && (
                          <p className="text-[11px] text-stone-500 truncate max-w-[200px]">
                            {item.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold text-stone-800">
                        {item.discountType === "percentage"
                          ? `${item.discountValue}%`
                          : `₹${Number(item.discountValue).toLocaleString("en-IN")}`}
                        {item.maxDiscount ? (
                          <span className="block text-[10px] font-normal text-stone-500">
                            Max ₹{Number(item.maxDiscount).toLocaleString("en-IN")}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-stone-700">
                        ₹{Number(item.minOrderValue || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-3 px-4 text-stone-600 font-mono">
                        {item.usedCount || 0} / {item.usageLimit ?? "∞"}
                      </td>
                      <td className="py-3 px-4 text-stone-600">
                        {item.expiresAt
                          ? new Date(item.expiresAt).toLocaleDateString("en-IN")
                          : "No expiry"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            isExpired
                              ? "bg-amber-100 text-amber-800"
                              : item.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-stone-200 text-stone-600"
                          }`}
                        >
                          {isExpired ? "Expired" : item.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item)}
                            title={item.isActive ? "Deactivate" : "Activate"}
                            className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit"
                            className="p-1.5 rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Delete"
                            className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-10000 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-serif font-bold text-stone-900">
                {modalMode === "create" ? "Create Coupon" : "Edit Coupon"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Coupon Code *
                </label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({ ...formData, code: e.target.value.toUpperCase() })
                  }
                  placeholder="e.g. BEYOND10"
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 font-mono uppercase"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  placeholder="10% off on orders above ₹10,000"
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Discount Type *
                  </label>
                  <select
                    value={formData.discountType}
                    onChange={(e) =>
                      setFormData({ ...formData, discountType: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Discount Value *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.discountValue}
                    onChange={(e) =>
                      setFormData({ ...formData, discountValue: e.target.value })
                    }
                    placeholder={formData.discountType === "percentage" ? "10" : "3000"}
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.minOrderValue}
                    onChange={(e) =>
                      setFormData({ ...formData, minOrderValue: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Max Discount Cap (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.maxDiscount}
                    onChange={(e) =>
                      setFormData({ ...formData, maxDiscount: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Usage Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.usageLimit}
                    onChange={(e) =>
                      setFormData({ ...formData, usageLimit: e.target.value })
                    }
                    placeholder="Unlimited"
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Expiry Date
                  </label>
                  <input
                    type="date"
                    value={formData.expiresAt}
                    onChange={(e) =>
                      setFormData({ ...formData, expiresAt: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) =>
                    setFormData({ ...formData, isActive: e.target.checked })
                  }
                />
                <span>Active</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 font-semibold hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-stone-900 text-white font-semibold hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? "Saving..."
                    : modalMode === "create"
                    ? "Create Coupon"
                    : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CouponList;
