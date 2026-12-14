import { Redis } from "ioredis"; // redis client library for node.js
import { env } from "./env.js";
import { logger } from "./logger.js";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  lazyConnect: true,
  connectTimeout: 2000,
  retryStrategy() {
    return null;
  },
});

redis.on("error", (err) => {
  logger.warn(`Redis error: ${err.message}`);
});

export async function checkRedisConnection() {
  try {
    const reply = await redis.ping();
    return reply === "PONG";
  } catch (err) {
    logger.warn("Redis connection failed");
    return false;
  }
}
