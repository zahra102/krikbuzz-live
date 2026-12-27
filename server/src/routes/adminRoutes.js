
import { Router } from "express";

import { requireAuth } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";

import {
  getModerationAnalyticsController,
  getModerationInsightsController
} from "../controllers/moderationAnalyticsController.js";

import {
  getOllamaHealth
} from "../controllers/ollamaHealthController.js";

const router = Router();

// All routes below require an authenticated administrator.
router.use(requireAuth, requireRole("ADMIN"));

// Existing cumulative moderation analytics.
router.get(
  "/moderation",
  getModerationAnalyticsController
);

// New historical moderation insights.
router.get(
  "/moderation/insights",
  getModerationInsightsController
);

// Existing Ollama health check.
router.get(
  "/ollama-health",
  getOllamaHealth
);

export default router;
