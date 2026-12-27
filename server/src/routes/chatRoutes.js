
import { Router } from "express";

import {
  createChatMessage,
  getMessages
} from "../controllers/chatController.js";

import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Retrieve previous match messages.
router.get("/:id/chat", getMessages);

// Only authenticated users can send messages.
router.post("/:id/chat", requireAuth, createChatMessage);

export default router;
