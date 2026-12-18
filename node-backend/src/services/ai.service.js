import axios from "axios";
import { envConfig } from "../config/envConfig.js";
import { AppError } from "../utils/AppError.js";

export const getAIHeaders = () => {
    const headers = {
        "Content-Type": "application/json",
    };
    if (envConfig.AI_SERVICE_API_KEY) {
        headers["X-AI-Service-Key"] = envConfig.AI_SERVICE_API_KEY;
    }
    return headers;
};

const handleAIServiceError = (error, actionName) => {
    if (error.code === "ECONNREFUSED" || error.code === "ENOTFOUND") {
        throw new AppError(
            `AI Service is unreachable at ${envConfig.AI_SERVICE_URL}. Please verify the FastAPI server is running.`,
            503
        );
    }
    if (error.code === "ECONNABORTED" || error.message?.toLowerCase().includes("timeout")) {
        throw new AppError(
            `AI Service timed out during ${actionName}. Please try again.`,
            504
        );
    }
    if (error.response) {
        const status = error.response.status;
        const detail = error.response.data?.detail || error.response.data?.message;
        if (status === 401 || status === 403) {
            throw new AppError(
                "AI Service authentication failed. Check AI_SERVICE_API_KEY configuration.",
                502
            );
        }
        throw new AppError(
            detail || `AI Service failed during ${actionName} (status ${status})`,
            status >= 400 && status < 500 ? status : 502
        );
    }
    throw new AppError(`AI Service error during ${actionName}`, 502);
};

export const queryAI = async ({
    question,
    documentId = null,
    chatHistory = [],
}) => {
    console.log(
        `[AI Query] docId=${documentId || "ALL"} historyCount=${chatHistory.length}`
    );

    try {
        const response = await axios.post(
            `${envConfig.AI_SERVICE_URL}/query`,
            {
                question,
                document_id: documentId ? String(documentId) : null,
                chat_history: chatHistory,
            },
            {
                headers: getAIHeaders(),
                timeout: 120000,
            }
        );

        return response.data;
    } catch (error) {
        handleAIServiceError(error, "query");
    }
};

export const ingestDocumentInAI = async ({
    fileUrl,
    documentId,
    filename,
}) => {
    try {
        const response = await axios.post(
            `${envConfig.AI_SERVICE_URL}/ingest`,
            {
                file_url: fileUrl,
                document_id: String(documentId),
                filename,
            },
            {
                headers: getAIHeaders(),
                timeout: 180000,
            }
        );
        return response.data;
    } catch (error) {
        handleAIServiceError(error, "document ingestion");
    }
};

export const deleteDocumentInAI = async (documentId) => {
    try {
        const response = await axios.delete(
            `${envConfig.AI_SERVICE_URL}/documents/${encodeURIComponent(String(documentId))}`,
            {
                headers: getAIHeaders(),
                timeout: 30000,
            }
        );
        return response.data;
    } catch (error) {
        handleAIServiceError(error, "vector deletion");
    }
};

export const checkAIServiceHealth = async () => {
    try {
        const response = await axios.get(`${envConfig.AI_SERVICE_URL}/health`, {
            timeout: 3000,
        });
        return response.data?.status === "ok" ? "connected" : "degraded";
    } catch {
        return "disconnected";
    }
};
