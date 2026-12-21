import { Queue } from "bullmq";
import { env } from "../config/env.js";

export const bullmqConnection = {
  url: env.REDIS_URL,
  maxRetriesPerRequest: null,
};

const defaultJobOptions = {
  attempts: 4,
  backoff: {
    type: "exponential" as const,
    delay: 2000,
  },
  removeOnComplete: 100,
  removeOnFail: 200,
};

export const syncQueue = new Queue("sync-queue", {
  connection: bullmqConnection,
  defaultJobOptions,
});

export const aiQueue = new Queue("ai-queue", {
  connection: bullmqConnection,
  defaultJobOptions,
});

export const maintenanceQueue = new Queue("maintenance-queue", {
  connection: bullmqConnection,
  defaultJobOptions,
});

export const allQueues = [syncQueue, aiQueue, maintenanceQueue];
