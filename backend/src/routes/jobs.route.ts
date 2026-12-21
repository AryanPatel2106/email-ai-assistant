import { Router } from "express";
import { requireAuth } from "../middleware/auth.middleware.js";
import { allQueues, maintenanceQueue } from "../workers/queues.js";

export const jobsRouter = Router();

jobsRouter.post("/jobs/test", requireAuth, async (_req, res) => {
  const { userId } = res.locals.user as { userId: string };

  const job = await maintenanceQueue.add("ping-test", {
    requestedBy: userId,
  });

  res.status(202).json({
    job_id: job.id,
    queue: "maintenance-queue",
    status: "queued",
  });
});

jobsRouter.get("/jobs/:taskId", requireAuth, async (req, res) => {
  const { userId } = res.locals.user as { userId: string };
  const taskId = String(req.params.taskId);

  let foundJob = null;
  for (const queue of allQueues) {
    const job = await queue.getJob(taskId);
    if (job) {
      foundJob = job;
      break;
    }
  }

  if (!foundJob) {
    res.status(404).json({
      error: {
        code: "JOB_NOT_FOUND",
        message: "Background job not found",
        details: null,
      },
    });
    return;
  }

  if (foundJob.data?.requestedBy && foundJob.data.requestedBy !== userId) {
    res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "You do not have access to this job",
        details: null,
      },
    });
    return;
  }

  const state = await foundJob.getState();

  res.status(200).json({
    job_id: foundJob.id,
    queue: foundJob.queueName,
    state,
    progress: foundJob.progress,
    result: foundJob.returnvalue ?? null,
    failed_reason: foundJob.failedReason ?? null,
  });
});
