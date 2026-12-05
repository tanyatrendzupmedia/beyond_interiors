import axiosClient from "./axiosClient.js";

/**
 * Send a message and recent conversation history to BEYOND AI.
 * Auth cookies are automatically included via axiosClient (withCredentials: true).
 */
export const sendAiMessage = async (message, history = []) => {
  return axiosClient.post(
    "/ai/chat",
    { message, history },
    { timeout: 25000 }
  );
};

export default {
  sendAiMessage,
};
