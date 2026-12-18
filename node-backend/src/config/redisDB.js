import { createClient } from "redis";
import { envConfig } from "./envConfig.js";

const isRedisConfigured = Boolean(envConfig.REDIS_HOST && envConfig.REDIS_PORT);

let redisConnected = false;
let errorLogged = false;
let fallbackWarned = false;

// In-memory TTL fallback used only when Redis is unreachable/unconfigured
const memoryStore = new Map();

const cleanupExpired = (key) => {
    const entry = memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
        memoryStore.delete(key);
        return null;
    }
    return entry;
};

const warnFallbackOnce = (reason) => {
    if (!fallbackWarned) {
        fallbackWarned = true;
        console.warn(
            `[Redis] Unavailable (${reason}). Using in-memory TTL fallback for sessions/OTP; tokens will not persist across server restarts.`
        );
    }
};

const redisClient = isRedisConfigured
    ? createClient({
          username: envConfig.REDIS_USERNAME,
          password: envConfig.REDIS_PASSWORD,
          socket: {
              host: envConfig.REDIS_HOST,
              port: Number(envConfig.REDIS_PORT),
              connectTimeout: 5000,
              reconnectStrategy: (retries) => {
                  // Stop flooding logs on unreachable DNS/host; back off and cap retries
                  if (retries >= 2) {
                      return false;
                  }
                  return Math.min(1000 * (retries + 1), 3000);
              },
          },
      })
    : null;

if (redisClient) {
    redisClient.on("ready", () => {
        redisConnected = true;
        errorLogged = false;
        fallbackWarned = false;
    });

    redisClient.on("end", () => {
        redisConnected = false;
    });

    redisClient.on("error", (err) => {
        redisConnected = false;
        if (!errorLogged) {
            errorLogged = true;
            console.error("Redis Client Error:", err.message || err);
        }
    });
}

const connectRedis = async () => {
    if (!redisClient) {
        warnFallbackOnce("REDIS_HOST or REDIS_PORT not configured");
        return;
    }

    try {
        await redisClient.connect();
        redisConnected = true;
        console.log("Redis DB connected successfully...");
    } catch (err) {
        redisConnected = false;
        console.error("Redis connection failed...", err.message);
        warnFallbackOnce(err.message);
    }
};

const isRedisReady = () => Boolean(redisClient && redisConnected && redisClient.isReady);

export const cacheStore = {
    async get(key) {
        if (isRedisReady()) {
            return await redisClient.get(key);
        }
        warnFallbackOnce("not connected");
        const entry = cleanupExpired(key);
        return entry ? entry.value : null;
    },

    async set(key, value, options = {}) {
        if (isRedisReady()) {
            return await redisClient.set(key, value, options);
        }
        warnFallbackOnce("not connected");
        const ttlSeconds = options?.EX;
        const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
        memoryStore.set(key, { value: String(value), expiresAt });
        return "OK";
    },

    async del(key) {
        if (isRedisReady()) {
            return await redisClient.del(key);
        }
        warnFallbackOnce("not connected");
        return memoryStore.delete(key) ? 1 : 0;
    },

    async incr(key, ttlSeconds = 600) {
        if (isRedisReady()) {
            const count = await redisClient.incr(key);
            if (count === 1 && ttlSeconds) {
                await redisClient.expire(key, ttlSeconds);
            }
            return count;
        }
        warnFallbackOnce("not connected");
        const entry = cleanupExpired(key);
        const nextVal = entry ? Number(entry.value) + 1 : 1;
        const expiresAt = entry?.expiresAt || (ttlSeconds ? Date.now() + ttlSeconds * 1000 : null);
        memoryStore.set(key, { value: String(nextVal), expiresAt });
        return nextVal;
    },
};

export const getRedisStatus = () => ({
    connected: isRedisReady(),
    mode: isRedisReady() ? "redis" : "memory-fallback",
    configured: isRedisConfigured,
});

export { redisClient, connectRedis };
