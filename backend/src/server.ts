import { app } from "./app.js";
import { ensureUsersTable, pool } from "./config/database.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { redis } from "./config/redis.js";

async function startServer() {
  await ensureUsersTable();

  const server = app.listen(env.PORT, () => {
    logger.info(`${env.PROJECT_NAME} API listening on port ${env.PORT}`);
  });

  function handleShutdown(signal: string) {
    logger.info(`Received ${signal}, shutting down...`);
    server.close(async () => {
      await pool.end();
      await redis.quit().catch(() => {});
      process.exit(0);
    });
  }

  process.on("SIGINT", () => handleShutdown("SIGINT"));
  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
}

startServer().catch((err) => {
  logger.error(`Failed to start server: ${err.message}`);
  process.exit(1);
});
