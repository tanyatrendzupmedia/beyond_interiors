import axiosClient from "../api/axiosClient.js";

export const couponService = {
  async validateCoupon(code, subtotal) {
    const res = await axiosClient.post("/coupons/validate", {
      code: String(code || "").trim().toUpperCase(),
      subtotal: Number(subtotal || 0),
    });
    return res?.data;
  },
};

export default couponService;
