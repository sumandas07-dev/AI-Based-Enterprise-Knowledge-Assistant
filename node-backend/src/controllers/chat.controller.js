import {
    createChat,
    getEmployeeChats,
    getChatWithMessages,
    sendMessage,
    regenerateMessage,
    renameChat,
    deleteChat,
} from "../services/chat.service.js";

// Create a new chat
export const createChatController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const { title, documentId } = req.body || {};
        const chatTitle =
            typeof title === "string" && title.trim()
                ? title.trim()
                : "New Chat";

        if (
            documentId !== undefined &&
            documentId !== null &&
            typeof documentId !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID",
            });
        }

        const chat = await createChat(
            employeeId,
            chatTitle,
            documentId || null
        );

        return res.status(201).json({
            success: true,
            message: "Chat created successfully",
            chat,
        });
    } catch (error) {
        next(error);
    }
};

// Get all chats of the logged-in user
export const getEmployeeChatsController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const chats = await getEmployeeChats(employeeId);

        return res.status(200).json({
            success: true,
            chats,
        });
    } catch (error) {
        next(error);
    }
};

// Get one chat with all its messages
export const getChatWithMessagesController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { chatId } = req.params;

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const result = await getChatWithMessages(chatId, employeeId);

        return res.status(200).json({
            success: true,
            chat: result.chat,
            messages: result.messages,
        });
    } catch (error) {
        next(error);
    }
};

// Send a message in a chat
export const sendMessageController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { chatId } = req.params;
        const { content, document_id } = req.body || {};

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const result = await sendMessage(
            chatId,
            employeeId,
            content,
            document_id
        );

        return res.status(200).json({
            success: true,
            message: "Message sent successfully",
            userMessage: result.userMessage,
            assistantMessage: result.assistantMessage,
        });
    } catch (error) {
        next(error);
    }
};

// Regenerate last assistant response in a chat
export const regenerateMessageController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { chatId } = req.params;
        const { document_id } = req.body || {};

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const result = await regenerateMessage(
            chatId,
            employeeId,
            document_id
        );

        return res.status(200).json({
            success: true,
            answer: result.assistantMessage.content,
            sources: result.assistantMessage.sources || [],
            userMessage: result.userMessage,
            assistantMessage: result.assistantMessage,
            conversationId: chatId,
        });
    } catch (error) {
        next(error);
    }
};

// Send a single message (creates chat if conversationId is not provided)
export const sendSingleMessageController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { question, conversationId, document_id } = req.body || {};

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required",
            });
        }

        let chatId = conversationId;
        if (!chatId) {
            const titlePreview =
                question.trim().length > 48
                    ? `${question.trim().slice(0, 48)}...`
                    : question.trim();
            const chat = await createChat(
                employeeId,
                titlePreview || "New Chat",
                document_id || null
            );
            chatId = chat._id.toString();
        }

        const result = await sendMessage(
            chatId,
            employeeId,
            question,
            document_id !== undefined ? document_id || null : undefined
        );

        return res.status(200).json({
            answer: result.assistantMessage.content,
            sources: result.assistantMessage.sources || [],
            conversationId: chatId,
            userMessage: result.userMessage,
            assistantMessage: result.assistantMessage,
        });
    } catch (error) {
        next(error);
    }
};

// Rename a chat session
export const renameChatController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { chatId } = req.params;
        const { title } = req.body || {};

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Title is required",
            });
        }

        const chat = await renameChat(chatId, employeeId, title.trim());

        return res.status(200).json({
            success: true,
            message: "Chat renamed successfully",
            chat,
        });
    } catch (error) {
        next(error);
    }
};

// Delete a chat session
export const deleteChatController = async (req, res, next) => {
    try {
        const employeeId = req.user?.userId;
        const { chatId } = req.params;

        if (!employeeId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        await deleteChat(chatId, employeeId);

        return res.status(200).json({
            success: true,
            message: "Chat deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};
