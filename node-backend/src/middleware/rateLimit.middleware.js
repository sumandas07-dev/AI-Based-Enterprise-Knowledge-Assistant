import { cacheStore } from "../config/redisDB.js";

export const createRateLimiter = ({
    keyPrefix = "rl",
    windowSeconds = 900,
    maxRequests = 15,
    message = "Too many requests. Please try again later.",
}) => {
    return async (req, res, next) => {
        try {
            const ip = req.ip || req.socket?.remoteAddress || "unknown";
            const emailPart =
                typeof req.body?.email === "string"
                    ? req.body.email.trim().toLowerCase()
                    : "";
            const key = `${keyPrefix}:${ip}:${emailPart}`;
            const attempts = await cacheStore.incr(key, windowSeconds);

            if (attempts > maxRequests) {
                return res.status(429).json({
                    success: false,
                    message,
                });
            }
            next();
        } catch (err) {
            // Never fail open/closed unpredictably; allow request if limiter fails
            next();
        }
    };
};
