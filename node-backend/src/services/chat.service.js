import mongoose from "mongoose";

import Chat from "../models/chat.schema.js";
import Message from "../models/messages.schema.js";
import Document from "../models/document.schema.js";
import { queryAI } from "./ai.service.js";
import { AppError } from "../utils/AppError.js";

const validateAuthorizedDocument = async (documentId) => {
    if (!documentId) return null;
    if (!mongoose.isValidObjectId(documentId)) {
        throw new AppError("Invalid document ID", 400);
    }
    const doc = await Document.findOne({
        _id: documentId,
        status: "completed",
    })
        .select("_id")
        .lean();
    if (!doc) {
        throw new AppError(
            "Selected document was not found or is not yet indexed.",
            404
        );
    }
    return doc._id.toString();
};

// Create a new chat
export const createChat = async (
    employeeId,
    title = "New Chat",
    documentId = null
) => {
    if (!employeeId) {
        throw new AppError("Employee ID is required", 401);
    }

    if (!mongoose.isValidObjectId(employeeId)) {
        throw new AppError("Invalid employee ID", 400);
    }

    const validatedDocId = await validateAuthorizedDocument(documentId);

    const chat = await Chat.create({
        employeeId,
        title,
        documentId: validatedDocId,
    });

    return chat;
};

// Get all chats belonging to an employee/user
export const getEmployeeChats = async (employeeId) => {
    if (!employeeId || !mongoose.isValidObjectId(employeeId)) {
        throw new AppError("Invalid user ID", 400);
    }

    return await Chat.find({ employeeId }).sort({ updatedAt: -1 }).lean();
};

// Get one chat belonging to the user
export const getChatById = async (chatId, employeeId) => {
    if (!chatId || !mongoose.isValidObjectId(chatId)) {
        throw new AppError("Invalid chat ID", 400);
    }
    if (!employeeId || !mongoose.isValidObjectId(employeeId)) {
        throw new AppError("Invalid user ID", 400);
    }

    const chat = await Chat.findOne({
        _id: chatId,
        employeeId,
    }).lean();

    if (!chat) {
        throw new AppError("Chat not found", 404);
    }

    return chat;
};

// Get a chat along with all of its messages
export const getChatWithMessages = async (chatId, employeeId) => {
    const chat = await getChatById(chatId, employeeId);

    const messages = await Message.find({ chatId })
        .sort({ createdAt: 1 })
        .lean();

    return {
        chat,
        messages,
    };
};

// Get the previous 5 messages for AI context
export const getPreviousMessages = async (chatId, beforeDate = null) => {
    if (!chatId || !mongoose.isValidObjectId(chatId)) {
        throw new AppError("Invalid chat ID", 400);
    }

    const filter = { chatId };
    if (beforeDate) {
        filter.createdAt = { $lt: beforeDate };
    }

    const messages = await Message.find(filter)
        .sort({ createdAt: -1 })
        .limit(5)
        .lean();

    return messages.reverse();
};

export const sendMessage = async (
    chatId,
    employeeId,
    content,
    documentIdOverride = undefined
) => {
    const chat = await getChatById(chatId, employeeId);

    if (typeof content !== "string") {
        throw new AppError("Message must be a string", 400);
    }

    const messageContent = content.trim();
    if (!messageContent) {
        throw new AppError("Message cannot be empty", 400);
    }

    // Resolve document scope: explicit override (including null for All Documents) or chat's stored documentId
    let effectiveDocId = chat.documentId ? chat.documentId.toString() : null;
    if (documentIdOverride !== undefined) {
        effectiveDocId = await validateAuthorizedDocument(documentIdOverride);
    }

    const previousMessages = await getPreviousMessages(chatId);
    const chatHistory = previousMessages.map((message) => ({
        role: message.role,
        content: message.content,
    }));

    const userMessage = await Message.create({
        chatId,
        role: "user",
        content: messageContent,
    });

    try {
        const aiResponse = await queryAI({
            question: messageContent,
            documentId: effectiveDocId,
            chatHistory,
        });

        if (
            !aiResponse ||
            typeof aiResponse.answer !== "string" ||
            !aiResponse.answer.trim()
        ) {
            throw new AppError("AI service returned an invalid response", 502);
        }

        const assistantMessage = await Message.create({
            chatId,
            role: "assistant",
            content: aiResponse.answer,
            sources: Array.isArray(aiResponse.sources) ? aiResponse.sources : [],
        });

        await Chat.findByIdAndUpdate(chatId, {
            $currentDate: { updatedAt: true },
        });

        return {
            userMessage,
            assistantMessage,
        };
    } catch (error) {
        // Roll back orphaned user message if AI generation failed
        await Message.deleteOne({ _id: userMessage._id }).catch(() => {});
        throw error;
    }
};

// Regenerate the last assistant response without creating a duplicate user message
export const regenerateMessage = async (
    chatId,
    employeeId,
    documentIdOverride = undefined
) => {
    const chat = await getChatById(chatId, employeeId);

    const lastUserMessage = await Message.findOne({
        chatId,
        role: "user",
    })
        .sort({ createdAt: -1 })
        .lean();

    if (!lastUserMessage) {
        throw new AppError("No user message found to regenerate from", 400);
    }

    let effectiveDocId = chat.documentId ? chat.documentId.toString() : null;
    if (documentIdOverride !== undefined) {
        effectiveDocId = await validateAuthorizedDocument(documentIdOverride);
    }

    const previousMessages = await getPreviousMessages(
        chatId,
        lastUserMessage.createdAt
    );
    const chatHistory = previousMessages.map((m) => ({
        role: m.role,
        content: m.content,
    }));

    const aiResponse = await queryAI({
        question: lastUserMessage.content,
        documentId: effectiveDocId,
        chatHistory,
    });

    if (
        !aiResponse ||
        typeof aiResponse.answer !== "string" ||
        !aiResponse.answer.trim()
    ) {
        throw new AppError("AI service returned an invalid response", 502);
    }

    // Remove previous assistant replies created after the last user message
    await Message.deleteMany({
        chatId,
        role: "assistant",
        createdAt: { $gte: lastUserMessage.createdAt },
    });

    const assistantMessage = await Message.create({
        chatId,
        role: "assistant",
        content: aiResponse.answer,
        sources: Array.isArray(aiResponse.sources) ? aiResponse.sources : [],
    });

    await Chat.findByIdAndUpdate(chatId, {
        $currentDate: { updatedAt: true },
    });

    return {
        userMessage: lastUserMessage,
        assistantMessage,
    };
};

// Rename a chat title
export const renameChat = async (chatId, employeeId, newTitle) => {
    await getChatById(chatId, employeeId);

    const updatedChat = await Chat.findByIdAndUpdate(
        chatId,
        { title: newTitle },
        { new: true }
    ).lean();

    return updatedChat;
};

// Delete a chat and all its messages
export const deleteChat = async (chatId, employeeId) => {
    await getChatById(chatId, employeeId);

    await Message.deleteMany({ chatId });
    await Chat.deleteOne({ _id: chatId });
};
