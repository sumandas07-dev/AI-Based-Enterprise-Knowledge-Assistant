import mongoose from "mongoose";
import Document from "../models/document.schema.js";
import {
    uploadPDFToCloudinary,
    deletePDFFromCloudinary,
} from "./cloudinary.service.js";
import {
    ingestDocumentInAI,
    deleteDocumentInAI,
} from "./ai.service.js";
import { AppError } from "../utils/AppError.js";

// Helper to extract Cloudinary Public ID from URL for legacy docs
const getPublicIdFromUrl = (url) => {
    try {
        const parts = url.split("/upload/");
        if (parts.length > 1) {
            const pathParts = parts[1].split("/");
            if (/^v\d+$/.test(pathParts[0])) {
                pathParts.shift();
            }
            return decodeURIComponent(pathParts.join("/"));
        }
        return null;
    } catch (e) {
        console.error("Failed to parse Cloudinary URL for publicId:", e);
        return null;
    }
};

// Strip sensitive/internal storage URLs from non-admin responses
const sanitizeDocumentForRole = (doc, role) => {
    if (!doc) return doc;
    if (role === "admin") {
        return doc;
    }
    const { cloudinaryUrl, cloudinaryPublicId, errorMessage, ...safeDoc } = doc;
    return safeDoc;
};

// Fetch documents list based on role
export const getDocuments = async (role) => {
    const filter = role === "employee" ? { status: "completed" } : {};
    const docs = await Document.find(filter)
        .sort({ createdAt: -1 })
        .populate("uploadedBy", "name email")
        .lean();

    return docs.map((doc) => sanitizeDocumentForRole(doc, role));
};

// Fetch single document
export const getDocumentById = async (id, role) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid document ID", 400);
    }

    const doc = await Document.findById(id)
        .populate("uploadedBy", "name email")
        .lean();

    if (!doc) {
        throw new AppError("Document not found", 404);
    }

    if (role === "employee" && doc.status !== "completed") {
        throw new AppError("Access denied. Document is not available.", 403);
    }

    return sanitizeDocumentForRole(doc, role);
};

// Upload document, save processing status, and trigger Python ingestion
export const uploadDocument = async (fileBuffer, filename, adminId) => {
    // 1. Verify PDF magic bytes (%PDF-)
    if (!fileBuffer || fileBuffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
        throw new AppError("Invalid PDF file content", 400);
    }

    // 2. Upload file to Cloudinary
    const cloudinaryUpload = await uploadPDFToCloudinary(fileBuffer, filename);

    // 3. Create document record in MongoDB
    const doc = await Document.create({
        filename,
        cloudinaryUrl: cloudinaryUpload.url,
        cloudinaryPublicId: cloudinaryUpload.publicId,
        fileSize: fileBuffer.length,
        uploadedBy: adminId,
        status: "processing",
    });

    // 4. Trigger ingestion in Python AI Service
    try {
        console.log(
            `Ingesting document into vector DB: ${filename} (ID: ${doc._id})`
        );

        const ingestResult = await ingestDocumentInAI({
            fileUrl: cloudinaryUpload.url,
            documentId: doc._id.toString(),
            filename,
        });

        doc.status = "completed";
        doc.chunkCount =
            ingestResult?.ingested_chunks ??
            (Array.isArray(ingestResult) ? ingestResult.length : 0);
        doc.errorMessage = undefined;
        await doc.save();
        console.log(`Successfully ingested: ${filename}`);
    } catch (error) {
        console.error(`Ingest failed for ${filename}:`, error.message);
        doc.status = "failed";
        doc.errorMessage = error.message || "Ingestion failed";
        await doc.save();
    }

    return doc;
};

// Retry ingestion for a failed document
export const retryDocumentIngestion = async (id) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid document ID", 400);
    }

    const doc = await Document.findById(id);
    if (!doc) {
        throw new AppError("Document not found", 404);
    }

    if (doc.status === "processing") {
        throw new AppError("Document is already being processed", 409);
    }

    doc.status = "processing";
    doc.errorMessage = undefined;
    await doc.save();

    try {
        const ingestResult = await ingestDocumentInAI({
            fileUrl: doc.cloudinaryUrl,
            documentId: doc._id.toString(),
            filename: doc.filename,
        });

        doc.status = "completed";
        doc.chunkCount =
            ingestResult?.ingested_chunks ??
            (Array.isArray(ingestResult) ? ingestResult.length : doc.chunkCount);
        doc.errorMessage = undefined;
        await doc.save();
    } catch (error) {
        doc.status = "failed";
        doc.errorMessage = error.message || "Retry ingestion failed";
        await doc.save();
    }

    return doc;
};

// Delete document consistently across Pinecone, Cloudinary, and MongoDB
export const deleteDocument = async (id) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid document ID", 400);
    }

    const doc = await Document.findById(id);
    if (!doc) {
        throw new AppError("Document not found", 404);
    }

    // 1. Delete vectors from Pinecone via Python AI Service FIRST
    // Abort deletion if vector deletion fails so orphaned vectors never remain searchable
    console.log(`Deleting vectors for document ID: ${id}`);
    await deleteDocumentInAI(id);

    // 2. Delete file from Cloudinary
    const publicId = doc.cloudinaryPublicId || getPublicIdFromUrl(doc.cloudinaryUrl);
    if (publicId) {
        console.log(`Deleting file from Cloudinary: ${publicId}`);
        await deletePDFFromCloudinary(publicId);
    }

    // 3. Delete record from MongoDB
    await Document.deleteOne({ _id: id });
};
