import { Router } from "express";
import { getStatisticsController } from "../controllers/statistics.controller.js";
import { authenticateUser, requirePasswordResetCompleted, requireAdmin } from "../middleware/auth.middleware.js";

const router = Router();

// Expose statistics endpoint (admin only)
router.get("/", authenticateUser, requirePasswordResetCompleted, requireAdmin, getStatisticsController);

export default router;
