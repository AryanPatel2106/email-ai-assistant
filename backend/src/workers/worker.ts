import { Worker } from "bullmq";
import { logger } from "../config/logger.js";
import { bullmqConnection } from "./queues.js";

const maintenanceWorker = new Worker(
  "maintenance-queue",
  async (job) => {
    if (job.name === "ping-test") {
      await job.updateProgress(50);
      await new Promise((resolve) => setTimeout(resolve, 300));
      await job.updateProgress(100);
      return {
        ok: true,
        message: "BullMQ worker processed job",
        processedAt: new Date().toISOString(),
      };
    }

    return { ok: true };
  },
  { connection: bullmqConnection, concurrency: 2 },
);

const syncWorker = new Worker(
  "sync-queue",
  async (job) => {
    logger.info(`Sync job ${job.id} (${job.name}) received`);
    return { ok: true };
  },
  { connection: bullmqConnection, concurrency: 2 },
);

const aiWorker = new Worker(
  "ai-queue",
  async (job) => {
    logger.info(`AI job ${job.id} (${job.name}) received`);
    return { ok: true };
  },
  { connection: bullmqConnection, concurrency: 2 },
);

const workers = [maintenanceWorker, syncWorker, aiWorker];

for (const worker of workers) {
  worker.on("completed", (job) => {
    logger.info(`Job ${job.id} on ${worker.name} completed`);
  });

  worker.on("failed", (job, err) => {
    logger.error(`Job ${job?.id} on ${worker.name} failed: ${err.message}`);
  });
}

logger.info("BullMQ workers listening on maintenance-queue, sync-queue, ai-queue");

async function shutdown(signal: string) {
  logger.info(`Worker received ${signal}, closing...`);
  for (const worker of workers) {
    await worker.close();
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
