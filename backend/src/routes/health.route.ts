import { Router } from "express";
import { checkDatabaseConnection } from "../config/database.js";
import { env } from "../config/env.js";
import { checkRedisConnection } from "../config/redis.js";

export const healthRouter = Router();

healthRouter.get("/health", async (req, res) => {
  const isDbConnected = await checkDatabaseConnection();
  const isRedisConnected = await checkRedisConnection();

  let dbStatus = "error";
  if (isDbConnected) {
    dbStatus = "connected";
  }

  let redisStatus = "error";
  if (isRedisConnected) {
    redisStatus = "connected";
  }

  const allHealthy = isDbConnected && isRedisConnected;

  if (allHealthy) {
    res.status(200).json({
      status: "ok",
      database: dbStatus,
      redis: redisStatus,
      environment: env.APP_ENV,
    });
    return;
  }

  res.status(503).json({
    status: "degraded",
    database: dbStatus,
    redis: redisStatus,
    environment: env.APP_ENV,
  });
});
