import React, { useState, useEffect } from "react";
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Search,
  CheckCircle,
  AlertCircle,
  X,
  Power,
  Truck,
  Wrench,
} from "lucide-react";
import {
  getAdminPincodes,
  createAdminPincode,
  updateAdminPincode,
  toggleAdminPincodeStatus,
  deleteAdminPincode,
} from "../../api/pincodeApi.js";

const INITIAL_FORM = {
  pincode: "",
  city: "",
  state: "",
  estimatedDays: "3-5 Days",
  deliveryAvailable: true,
  installationAvailable: true,
  whiteGlove: true,
  isActive: true,
};

const PincodeList = () => {
  const [pincodes, setPincodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [alert, setAlert] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [selectedId, setSelectedId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const fetchPincodes = async (searchQuery = search) => {
    try {
      setLoading(true);
      const res = await getAdminPincodes(
        searchQuery ? { search: searchQuery } : {}
      );
      setPincodes(res?.data?.pincodes || []);
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to load serviceable pincodes.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPincodes();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchPincodes(search);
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
      pincode: item.pincode || "",
      city: item.city || "",
      state: item.state || "",
      estimatedDays: item.estimatedDays || "3-5 Days",
      deliveryAvailable: Boolean(item.deliveryAvailable),
      installationAvailable: Boolean(item.installationAvailable),
      whiteGlove: Boolean(item.whiteGlove),
      isActive: Boolean(item.isActive),
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setAlert(null);
    try {
      if (modalMode === "create") {
        await createAdminPincode(formData);
        setAlert({ type: "success", message: "Serviceable PIN code added." });
      } else {
        await updateAdminPincode(selectedId, formData);
        setAlert({ type: "success", message: "PIN code updated successfully." });
      }
      setIsModalOpen(false);
      await fetchPincodes();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to save PIN code.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item) => {
    try {
      await toggleAdminPincodeStatus(item._id, !item.isActive);
      setAlert({
        type: "success",
        message: `PIN code ${item.pincode} ${!item.isActive ? "activated" : "deactivated"}.`,
      });
      await fetchPincodes();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to update PIN code status.",
      });
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete PIN code ${item.pincode} (${item.city})?`)) return;
    try {
      await deleteAdminPincode(item._id);
      setAlert({ type: "success", message: `PIN code ${item.pincode} deleted.` });
      await fetchPincodes();
    } catch (err) {
      setAlert({
        type: "error",
        message: err?.message || "Failed to delete PIN code.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-stone-900 flex items-center gap-2">
            <MapPin className="w-6 h-6 text-[#A73D4D]" />
            Serviceable Pincodes
          </h1>
          <p className="text-xs text-stone-500 mt-1">
            Manage delivery &amp; installation availability across Indian PIN codes.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Pincode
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
            placeholder="Search by PIN code, city, or state..."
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
                <th className="py-3 px-4 font-semibold">PIN Code</th>
                <th className="py-3 px-4 font-semibold">City &amp; State</th>
                <th className="py-3 px-4 font-semibold">Est. Delivery</th>
                <th className="py-3 px-4 font-semibold">Services</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-stone-400">
                    Loading pincodes...
                  </td>
                </tr>
              ) : pincodes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-stone-500">
                    No pincodes found. Click &ldquo;Add Pincode&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                pincodes.map((item) => (
                  <tr key={item._id} className="hover:bg-stone-50/60">
                    <td className="py-3 px-4 font-mono font-bold text-stone-900">
                      {item.pincode}
                    </td>
                    <td className="py-3 px-4 text-stone-700">
                      {item.city}, {item.state}
                    </td>
                    <td className="py-3 px-4 text-stone-600">{item.estimatedDays}</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {item.deliveryAvailable && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-medium border border-emerald-200">
                            <Truck className="w-3 h-3" /> Delivery
                          </span>
                        )}
                        {item.installationAvailable && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-medium border border-amber-200">
                            <Wrench className="w-3 h-3" /> Installation
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {item.isActive ? "Active" : "Inactive"}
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
                ))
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
                {modalMode === "create" ? "Add Serviceable Pincode" : "Edit Pincode"}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  6-Digit PIN Code *
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={formData.pincode}
                  onChange={(e) =>
                    setFormData({ ...formData, pincode: e.target.value.replace(/\D/g, "") })
                  }
                  placeholder="e.g. 122002"
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    placeholder="Gurugram"
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    placeholder="Haryana"
                    className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Estimated Delivery Time
                </label>
                <input
                  type="text"
                  value={formData.estimatedDays}
                  onChange={(e) =>
                    setFormData({ ...formData, estimatedDays: e.target.value })
                  }
                  placeholder="2-3 Days"
                  className="w-full px-3 py-2 border border-stone-300 rounded-xl focus:outline-none focus:border-stone-900"
                />
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.deliveryAvailable}
                    onChange={(e) =>
                      setFormData({ ...formData, deliveryAvailable: e.target.checked })
                    }
                  />
                  <span>Delivery Available</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.installationAvailable}
                    onChange={(e) =>
                      setFormData({ ...formData, installationAvailable: e.target.checked })
                    }
                  />
                  <span>Certified Installation Available</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.whiteGlove}
                    onChange={(e) =>
                      setFormData({ ...formData, whiteGlove: e.target.checked })
                    }
                  />
                  <span>White-Glove Room Positioning</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.isActive}
                    onChange={(e) =>
                      setFormData({ ...formData, isActive: e.target.checked })
                    }
                  />
                  <span>Active</span>
                </label>
              </div>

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
                    ? "Create Pincode"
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

export default PincodeList;
