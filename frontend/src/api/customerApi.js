import axiosClient from "./axiosClient.js";

/**
 * Customer Management APIs for Beyond Interiors (Admin)
 */
export const getCustomers = async (params) => {
  return await axiosClient.get("/admin/customers", { params });
};

export const getCustomer = async (id) => {
  return await axiosClient.get(`/admin/customers/${id}`);
};

export const updateCustomerStatus = async (id, status) => {
  return await axiosClient.patch(`/admin/customers/${id}/status`, { status });
};

/**
 * Public Customer Storefront APIs (Installations, Tracking, Support)
 */
export const getInstallationServices = async () => {
  try {
    const res = await axiosClient.get("/public/installations/services");
    return res.data?.services || res.services || [];
  } catch (err) {
    console.error("Error fetching services", err);
    return [];
  }
};

export const bookInstallationService = async (bookingData) => {
  return await axiosClient.post("/public/installations/book", bookingData);
};

export const trackOrder = async (orderNumber) => {
  return await axiosClient.get(`/public/tracking/order/${orderNumber}`);
};

export const trackInstallation = async (bookingNumber) => {
  return await axiosClient.get(`/public/tracking/installation/${bookingNumber}`);
};

export const submitSupportTicket = async (ticketData) => {
  return await axiosClient.post("/public/support/ticket", ticketData);
};

export default {
  getCustomers,
  getCustomer,
  updateCustomerStatus,
  getInstallationServices,
  bookInstallationService,
  trackOrder,
  trackInstallation,
  submitSupportTicket,
};
