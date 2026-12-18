import { Router } from "express";
import {
    getSettingsController,
    updateSettingsController,
} from "../controllers/settings.controller.js";
import {
    authenticateUser,
    requirePasswordResetCompleted,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateUser, requirePasswordResetCompleted);

router.get("/", getSettingsController);
router.put("/", updateSettingsController);

export default router;
