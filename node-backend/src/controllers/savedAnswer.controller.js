import mongoose from "mongoose";
import SavedAnswer from "../models/savedAnswer.schema.js";
import { AppError } from "../utils/AppError.js";

export const getSavedAnswersController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        const savedAnswers = await SavedAnswer.find({ userId })
            .sort({ createdAt: -1 })
            .lean();

        res.status(200).json({
            success: true,
            savedAnswers,
        });
    } catch (error) {
        next(error);
    }
};

export const createSavedAnswerController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        const userRole = req.user?.role;
        const { chatId, question, answer, sources, note } = req.body || {};

        if (!question || typeof question !== "string" || !question.trim()) {
            throw new AppError("Question text is required", 400);
        }
        if (!answer || typeof answer !== "string" || !answer.trim()) {
            throw new AppError("Answer text is required", 400);
        }

        if (chatId && !mongoose.isValidObjectId(chatId)) {
            throw new AppError("Invalid chat ID", 400);
        }

        const saved = await SavedAnswer.create({
            userId,
            userRole,
            chatId: chatId || undefined,
            question: question.trim(),
            answer: answer.trim(),
            sources: Array.isArray(sources) ? sources : [],
            note: typeof note === "string" ? note.trim() : undefined,
        });

        res.status(201).json({
            success: true,
            message: "Answer saved successfully",
            savedAnswer: saved,
        });
    } catch (error) {
        next(error);
    }
};

export const deleteSavedAnswerController = async (req, res, next) => {
    try {
        const userId = req.user?.userId;
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            throw new AppError("Invalid saved answer ID", 400);
        }

        const deleted = await SavedAnswer.findOneAndDelete({
            _id: id,
            userId,
        });

        if (!deleted) {
            throw new AppError("Saved answer not found", 404);
        }

        res.status(200).json({
            success: true,
            message: "Saved answer removed",
        });
    } catch (error) {
        next(error);
    }
};
