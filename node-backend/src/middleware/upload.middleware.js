import multer from "multer";
import path from "path";
import { AppError } from "../utils/AppError.js";

const storage = multer.memoryStorage();

const EXCEL_MIME_TYPES = new Set([
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "application/octet-stream",
]);

const excelFileFilter = (req, file, cb) => {
    const allowedExtensions = [".xlsx", ".xls"];
    const extension = path.extname(file.originalname || "").toLowerCase();

    if (
        allowedExtensions.includes(extension) &&
        (!file.mimetype || EXCEL_MIME_TYPES.has(file.mimetype))
    ) {
        cb(null, true);
    } else {
        cb(new AppError("Only Excel (.xlsx, .xls) files are allowed", 400));
    }
};

export const uploadExcel = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
    fileFilter: excelFileFilter,
}).single("file");

export const MAX_PDF_FILE_SIZE = 25 * 1024 * 1024; // 25MB max

export const uploadDocument = multer({
    storage,
    limits: { fileSize: MAX_PDF_FILE_SIZE },
    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname || "").toLowerCase();
        const isPdfMime =
            file.mimetype === "application/pdf" ||
            file.mimetype === "application/x-pdf";

        if (extension === ".pdf" && isPdfMime) {
            cb(null, true);
        } else {
            cb(new AppError("Only valid PDF files are allowed", 400));
        }
    },
}).single("file");
