
import { Router } from "express";

import {
  signup,
  login,
  getMe
} from "../controllers/authController.js";

import {
  requireAuth
} from "../middleware/authMiddleware.js";

const router = Router();

// Register
router.post("/signup", signup);

// Login
router.post("/login", login);

// Get logged-in user (protected)
router.get("/me", requireAuth, getMe);

export default router;
