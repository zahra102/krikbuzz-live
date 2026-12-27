
import { Router } from "express";

import {
  createPrediction,
  getMyPrediction,
  getLeaderboard
} from "../controllers/predictionController.js";

import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Submit a prediction.
router.post("/:id/predictions", requireAuth, createPrediction);

// Retrieve the logged-in user's prediction status.
router.get("/:id/predictions/me", requireAuth, getMyPrediction);

// Leaderboard is public.
router.get("/:id/leaderboard", getLeaderboard);

export default router;
