import { Router } from "express";
import {
    getSavedAnswersController,
    createSavedAnswerController,
    deleteSavedAnswerController,
} from "../controllers/savedAnswer.controller.js";
import {
    authenticateUser,
    requirePasswordResetCompleted,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateUser, requirePasswordResetCompleted);

router.get("/", getSavedAnswersController);
router.post("/", createSavedAnswerController);
router.delete("/:id", deleteSavedAnswerController);

export default router;
