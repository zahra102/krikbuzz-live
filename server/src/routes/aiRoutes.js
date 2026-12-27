import { Router } from "express";
import { askMatch } from "../controllers/aiController.js";
const router = Router(); router.post("/:id/ask", askMatch); export default router;
