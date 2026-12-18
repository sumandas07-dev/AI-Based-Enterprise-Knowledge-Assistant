import { Router } from "express";
import {
    getDocumentsController,
    getDocumentByIdController,
    uploadDocumentController,
    retryDocumentController,
    deleteDocumentController,
} from "../controllers/document.controller.js";

import { uploadDocument } from "../middleware/upload.middleware.js";
import {
    authenticateUser,
    requirePasswordResetCompleted,
    requireAdmin,
    requireEmployee,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(authenticateUser, requirePasswordResetCompleted);

// Retrieve documents (employees see completed only; admins see all)
router.get("/", requireEmployee, getDocumentsController);

// Retrieve single document details
router.get("/:id", requireEmployee, getDocumentByIdController);

// Upload new PDF document (admin only)
router.post("/", requireAdmin, uploadDocument, uploadDocumentController);

// Retry failed ingestion (admin only)
router.post("/:id/retry", requireAdmin, retryDocumentController);

// Delete a document (admin only)
router.delete("/:id", requireAdmin, deleteDocumentController);

export default router;
