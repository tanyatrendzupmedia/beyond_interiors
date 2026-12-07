import axiosClient from "../api/axiosClient.js";

/**
 * Pincode Availability Service
 * Validates 6-digit Indian PIN codes and checks logistics & installation serviceability via MongoDB API.
 */
export const pincodeService = {
  isValidFormat(pincode) {
    if (!pincode) return false;
    const clean = String(pincode).trim();
    return /^[1-9][0-9]{5}$/.test(clean);
  },

  async checkAvailability(pincode) {
    const clean = String(pincode || "").trim();

    if (!this.isValidFormat(clean)) {
      return {
        available: false,
        deliveryAvailable: false,
        installationAvailable: false,
        message: "Please enter a valid 6-digit Indian PIN code.",
      };
    }

    try {
      const res = await axiosClient.get(`/pincodes/check/${encodeURIComponent(clean)}`);
      return (
        res?.data || {
          available: false,
          message: `Delivery is currently not available for PIN code ${clean}.`,
        }
      );
    } catch (err) {
      return {
        available: false,
        deliveryAvailable: false,
        installationAvailable: false,
        message:
          err?.message || "Unable to verify PIN code availability right now. Please try again.",
      };
    }
  },
};

export default pincodeService;
