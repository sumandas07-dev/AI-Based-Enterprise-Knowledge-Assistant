import Employee from "../models/employee.schema.js";
import Document from "../models/document.schema.js";
import Chat from "../models/chat.schema.js";
import Message from "../models/messages.schema.js";
import { checkAIServiceHealth } from "../services/ai.service.js";
import { getRedisStatus } from "../config/redisDB.js";

// Fetch system statistics for Admin Dashboard
export const getStatisticsController = async (req, res, next) => {
    try {
        const [
            totalEmployees,
            activeEmployees,
            inactiveEmployees,
            totalDocuments,
            indexedDocuments,
            failedDocuments,
            processingDocuments,
            totalChats,
            totalMessages,
            recentDocuments,
            aiServiceStatus,
        ] = await Promise.all([
            Employee.countDocuments(),
            Employee.countDocuments({ isActive: true }),
            Employee.countDocuments({ isActive: false }),
            Document.countDocuments(),
            Document.countDocuments({ status: "completed" }),
            Document.countDocuments({ status: "failed" }),
            Document.countDocuments({ status: "processing" }),
            Chat.countDocuments(),
            Message.countDocuments(),
            Document.find()
                .sort({ createdAt: -1 })
                .limit(5)
                .select("filename status fileSize chunkCount createdAt uploadedBy")
                .populate("uploadedBy", "name")
                .lean(),
            checkAIServiceHealth(),
        ]);

        const redisStatus = getRedisStatus();

        return res.status(200).json({
            success: true,
            statistics: {
                totalEmployees,
                activeEmployees,
                inactiveEmployees,
                totalDocuments,
                indexedDocuments,
                failedDocuments,
                processingDocuments,
                totalChats,
                totalMessages,
                recentDocuments,
                services: {
                    nodeBackend: "connected",
                    mongoDB: "connected",
                    redis: redisStatus.connected ? "connected" : "fallback",
                    redisMode: redisStatus.mode,
                    aiService: aiServiceStatus,
                },
            },
        });
    } catch (error) {
        next(error);
    }
};
