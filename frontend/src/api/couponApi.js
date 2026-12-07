import axiosClient from "./axiosClient.js";

export const getAdminCoupons = async (params = {}) => {
  return axiosClient.get("/admin/coupons", { params });
};

export const createAdminCoupon = async (payload) => {
  return axiosClient.post("/admin/coupons", payload);
};

export const updateAdminCoupon = async (id, payload) => {
  return axiosClient.put(`/admin/coupons/${id}`, payload);
};

export const toggleAdminCouponStatus = async (id, isActive) => {
  return axiosClient.patch(`/admin/coupons/${id}/status`, { isActive });
};

export const deleteAdminCoupon = async (id) => {
  return axiosClient.delete(`/admin/coupons/${id}`);
};

export default {
  getAdminCoupons,
  createAdminCoupon,
  updateAdminCoupon,
  toggleAdminCouponStatus,
  deleteAdminCoupon,
};
