import request from "supertest";
// request from supertest allows you to send HTTP requests to your Express 
// backend during testing and check the responses without 
// manually using Postman or a browser.
import { afterAll, describe, expect, it } from "vitest";
// afterAll is a function that runs after all tests are completed.
// describe is a function that groups tests together.
// expect is a function that asserts a value.
// it is a function that defines a test.
import { app } from "../src/app.js";
import { pool } from "../src/config/database.js";
import { redis } from "../src/config/redis.js";

describe("GET /api/v1/health", () => {
  it("returns 200 ok when database and redis are connected", async () => {
    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
    expect(res.body.redis).toBe("connected");
  });
});

afterAll(async () => {
  await pool.end();
  await redis.quit().catch(() => { });
});
