import express from "express";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import connectMongoDB from "./config/mongoDB.js";
import { connectRedis, getRedisStatus } from "./config/redisDB.js";
import { envConfig } from "./config/envConfig.js";
import { checkAIServiceHealth } from "./services/ai.service.js";

import authRoutes from "./routes/auth.route.js";
import employeeRoutes from "./routes/employee.route.js";
import chatRoutes from "./routes/chat.route.js";
import documentRoutes from "./routes/document.route.js";
import statisticsRoutes from "./routes/statistics.route.js";
import savedAnswerRoutes from "./routes/savedAnswer.route.js";
import settingsRoutes from "./routes/settings.route.js";

import { sendSingleMessageController } from "./controllers/chat.controller.js";
import {
    authenticateUser,
    requirePasswordResetCompleted,
} from "./middleware/auth.middleware.js";

export const createApp = () => {
    const app = express();

    app.use(cookieParser());
    app.use(express.json({ limit: "2mb" }));

    const configuredOrigins = envConfig.CORS_ORIGIN
        ? envConfig.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
        : [];

    // CORS Middleware with credential support and origin allowlist
    app.use((req, res, next) => {
        const origin = req.headers.origin;
        const isLocalDevOrigin =
            typeof origin === "string" &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
        const isAllowedOrigin =
            origin && (configuredOrigins.includes(origin) || isLocalDevOrigin);

        if (isAllowedOrigin) {
            res.header("Access-Control-Allow-Origin", origin);
        } else if (configuredOrigins.length > 0) {
            res.header("Access-Control-Allow-Origin", configuredOrigins[0]);
        } else {
            res.header("Access-Control-Allow-Origin", "http://localhost:5173");
        }

        res.header("Vary", "Origin");
        res.header("Access-Control-Allow-Credentials", "true");
        res.header("Access-Control-Allow-Methods", "GET,PUT,POST,DELETE,OPTIONS");
        res.header(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, Content-Length, X-Requested-With"
        );
        if (req.method === "OPTIONS") {
            return res.sendStatus(200);
        }
        next();
    });

    // Health check endpoint
    app.get("/health", async (req, res) => {
        const redisStatus = getRedisStatus();
        const mongoConnected = mongoose.connection.readyState === 1;
        const aiStatus = await checkAIServiceHealth();

        res.status(200).json({
            status: "ok",
            service: "node-backend",
            mongodb: mongoConnected ? "connected" : "disconnected",
            redis: redisStatus.connected ? "connected" : "disconnected",
            redisMode: redisStatus.mode,
            aiService: aiStatus,
        });
    });

    app.use("/api/auth", authRoutes);
    app.use("/api/employees", employeeRoutes);
    app.use("/api/chats", chatRoutes);
    app.use("/api/history", chatRoutes);
    app.use("/api/documents", documentRoutes);
    app.use("/api/statistics", statisticsRoutes);
    app.use("/api/saved-answers", savedAnswerRoutes);
    app.use("/api/settings", settingsRoutes);
    app.post(
        "/api/chat",
        authenticateUser,
        requirePasswordResetCompleted,
        sendSingleMessageController
    );

    // Global error handler (sanitized responses, no stack leakage)
    app.use((err, req, res, next) => {
        // Multer errors
        if (err?.name === "MulterError") {
            const msg =
                err.code === "LIMIT_FILE_SIZE"
                    ? "Uploaded file exceeds the maximum allowed size limit."
                    : err.message;
            return res.status(400).json({
                success: false,
                message: msg,
            });
        }

        // Mongoose validation / cast errors
        if (err?.name === "ValidationError") {
            const firstMessage = Object.values(err.errors || {})[0]?.message;
            return res.status(400).json({
                success: false,
                message: firstMessage || "Validation error",
            });
        }

        if (err?.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid identifier format",
            });
        }

        if (err?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A record with this value already exists",
            });
        }

        const statusCode = err?.statusCode || 500;
        if (statusCode >= 500) {
            console.error("[Server Error]", err);
        }

        const message =
            statusCode < 500 || envConfig.NODE_ENV !== "production"
                ? err?.message || "Internal server error"
                : "Internal server error";

        res.status(statusCode).json({
            success: false,
            message,
        });
    });

    return app;
};

const startServer = async () => {
    try {
        await connectMongoDB();
        await connectRedis();

        const app = createApp();
        app.listen(envConfig.PORT, () => {
            console.log(`Node Backend is running on port ${envConfig.PORT}...`);
        });
    } catch (err) {
        console.error("Server connection failed...", err.message);
        process.exit(1);
    }
};

import { pathToFileURL } from "url";

const isDirectRun =
    Boolean(process.argv[1]) &&
    import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
    startServer();
}
