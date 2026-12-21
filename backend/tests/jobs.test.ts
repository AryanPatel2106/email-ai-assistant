import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { ensureUsersTable, pool } from "../src/config/database.js";
import { redis } from "../src/config/redis.js";
import { allQueues, maintenanceQueue } from "../src/workers/queues.js";

const userAEmail = `job_a_${Date.now()}@example.com`;
const userBEmail = `job_b_${Date.now()}@example.com`;
let tokenA = "";
let tokenB = "";
let createdJobId = "";

beforeAll(async () => {
  await ensureUsersTable();

  const resA = await request(app).post("/api/v1/auth/register").send({
    name: "Job User A",
    email: userAEmail,
    password: "StrongPassword123!",
  });
  tokenA = resA.body.access_token;

  const resB = await request(app).post("/api/v1/auth/register").send({
    name: "Job User B",
    email: userBEmail,
    password: "StrongPassword123!",
  });
  tokenB = resB.body.access_token;
});

describe("Jobs API (/api/v1/jobs)", () => {
  it("blocks unauthenticated requests with 401", async () => {
    const res = await request(app).post("/api/v1/jobs/test");
    expect(res.status).toBe(401);
  });

  it("enqueues a diagnostic job and returns 202 with job_id", async () => {
    const res = await request(app)
      .post("/api/v1/jobs/test")
      .set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(202);
    expect(res.body.job_id).toBeTruthy();
    expect(res.body.queue).toBe("maintenance-queue");
    expect(res.body.status).toBe("queued");
    createdJobId = res.body.job_id;
  });

  it("returns job status for the owning user", async () => {
    const res = await request(app)
      .get(`/api/v1/jobs/${createdJobId}`)
      .set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(200);
    expect(res.body.job_id).toBe(createdJobId);
    expect(["waiting", "active", "completed", "delayed"]).toContain(
      res.body.state,
    );
  });

  it("blocks another user from reading someone else's job (403)", async () => {
    const res = await request(app)
      .get(`/api/v1/jobs/${createdJobId}`)
      .set("Authorization", `Bearer ${tokenB}`);

    expect(res.status).toBe(403);
  });

  it("returns 404 for unknown job id", async () => {
    const res = await request(app)
      .get("/api/v1/jobs/nonexistent-job-999")
      .set("Authorization", `Bearer ${tokenA}`);

    expect(res.status).toBe(404);
  });
});

afterAll(async () => {
  if (createdJobId) {
    const job = await maintenanceQueue.getJob(createdJobId);
    await job?.remove().catch(() => {});
  }
  await pool.query("DELETE FROM users WHERE email = ANY($1)", [
    [userAEmail, userBEmail],
  ]);
  for (const queue of allQueues) {
    await queue.close();
  }
  await pool.end();
  await redis.quit().catch(() => {});
});
