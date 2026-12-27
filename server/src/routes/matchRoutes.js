import { Router } from "express";
import { getMatches, getBalls } from "../controllers/matchController.js";
const router = Router(); router.get("/", getMatches); router.get("/:id/balls", getBalls); export default router;
