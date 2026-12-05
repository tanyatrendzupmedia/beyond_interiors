import express from "express";
import { handleAiChat } from "../controllers/aiController.js";

const router = express.Router();

// BEYOND AI Shopping & Interior Concierge Endpoint
router.post("/chat", handleAiChat);

export default router;
