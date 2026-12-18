import express from "express";

import {
    createChatController,
    getEmployeeChatsController,
    getChatWithMessagesController,
    sendMessageController,
    regenerateMessageController,
    renameChatController,
    deleteChatController,
} from "../controllers/chat.controller.js";

import {
    authenticateUser,
    requirePasswordResetCompleted,
} from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(authenticateUser, requirePasswordResetCompleted);

// Create a new chat
router.post("/", createChatController);

// Get all chats of logged-in user
router.get("/", getEmployeeChatsController);

// Send a message
router.post("/:chatId/message", sendMessageController);

// Regenerate last assistant response
router.post("/:chatId/regenerate", regenerateMessageController);

// Get one chat with all messages
router.get("/:chatId", getChatWithMessagesController);

// Rename a chat
router.put("/:chatId", renameChatController);

// Delete a chat
router.delete("/:chatId", deleteChatController);

export default router;
