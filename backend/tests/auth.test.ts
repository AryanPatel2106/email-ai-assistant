import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { ensureUsersTable, pool } from "../src/config/database.js";
import { redis } from "../src/config/redis.js";

const testEmail = `test_${Date.now()}@example.com`;
const testPassword = "StrongPassword123!";
let accessToken = "";
let refreshCookie: string[] = [];

beforeAll(async () => {
  await ensureUsersTable();
});

describe("Auth API (/api/v1/auth)", () => {
  it("registers a new user and returns 201 with access_token", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Aryan Test",
      email: testEmail,
      password: testPassword,
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(testEmail);
    expect(res.body.user.password_hash).toBeUndefined();
    expect(res.body.access_token).toBeTruthy();

    accessToken = res.body.access_token;
    const cookies = res.headers["set-cookie"];
    expect(cookies).toBeDefined();
    if (Array.isArray(cookies)) {
      refreshCookie = cookies;
    }
  });

  it("rejects duplicate email registration with 409", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Duplicate User",
      email: testEmail,
      password: testPassword,
    });

    expect(res.status).toBe(409);
  });

  it("rejects wrong password login with 401", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: testEmail,
      password: "WrongPassword999",
    });

    expect(res.status).toBe(401);
  });

  it("logs in existing user and returns 200", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({
      email: testEmail,
      password: testPassword,
    });

    expect(res.status).toBe(200);
    expect(res.body.access_token).toBeTruthy();
    accessToken = res.body.access_token;
  });

  it("blocks /auth/me without token (401)", async () => {
    const res = await request(app).get("/api/v1/auth/me");
    expect(res.status).toBe(401);
  });

  it("returns current user on /auth/me with valid Bearer token", async () => {
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(testEmail);
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it("issues a new access token on /auth/refresh with refresh cookie", async () => {
    const res = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", refreshCookie);

    expect(res.status).toBe(200);
    expect(res.body.access_token).toBeTruthy();
  });

  it("clears cookie on /auth/logout with 204", async () => {
    const res = await request(app).post("/api/v1/auth/logout");
    expect(res.status).toBe(204);
  });
});

afterAll(async () => {
  await pool.query("DELETE FROM users WHERE email = $1", [testEmail]);
  await pool.end();
  await redis.quit().catch(() => {});
});
