import axiosClient from "./axiosClient.js";

export const getAdminPincodes = async (params = {}) => {
  return axiosClient.get("/admin/pincodes", { params });
};

export const createAdminPincode = async (payload) => {
  return axiosClient.post("/admin/pincodes", payload);
};

export const updateAdminPincode = async (id, payload) => {
  return axiosClient.put(`/admin/pincodes/${id}`, payload);
};

export const toggleAdminPincodeStatus = async (id, isActive) => {
  return axiosClient.patch(`/admin/pincodes/${id}/status`, { isActive });
};

export const deleteAdminPincode = async (id) => {
  return axiosClient.delete(`/admin/pincodes/${id}`);
};

export default {
  getAdminPincodes,
  createAdminPincode,
  updateAdminPincode,
  toggleAdminPincodeStatus,
  deleteAdminPincode,
};
