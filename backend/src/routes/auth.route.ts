import { Router, type Response } from "express";
import { pool } from "../config/database.js";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { loginSchema, registerSchema } from "../schemas/auth.schema.js";
import {
  hashPassword,
  signAccessToken,
  signRefreshToken,
  verifyJwt,
  verifyPassword,
} from "../utils/auth.js";

export const authRouter = Router();

const REFRESH_COOKIE_NAME = "refresh_token";

function setRefreshCookie(res: Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.APP_ENV === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

authRouter.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Invalid input",
        details: parsed.error.issues,
      },
    });
    return;
  }

  const { name, email, password } = parsed.data;

  const existing = await pool.query(
    "SELECT user_id FROM users WHERE email = $1",
    [email],
  );
  if (existing.rows.length > 0) {
    res.status(409).json({
      error: {
        code: "EMAIL_EXISTS",
        message: "An account with this email already exists",
        details: null,
      },
    });
    return;
  }

  const passwordHash = await hashPassword(password);

  const inserted = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING user_id, name, email, created_at`,
    [name, email, passwordHash],
  );

  const user = inserted.rows[0];
  const accessToken = signAccessToken(user.user_id, user.email);
  const refreshToken = signRefreshToken(user.user_id);

  setRefreshCookie(res, refreshToken);

  res.status(201).json({
    user,
    access_token: accessToken,
  });
});

authRouter.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message || "Invalid input",
        details: parsed.error.issues,
      },
    });
    return;
  }

  const { email, password } = parsed.data;

  const found = await pool.query(
    `SELECT user_id, name, email, password_hash, is_active, created_at
     FROM users
     WHERE email = $1`,
    [email],
  );

  const user = found.rows[0];
  if (!user || !user.password_hash || !user.is_active) {
    res.status(401).json({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
        details: null,
      },
    });
    return;
  }

  const isValid = await verifyPassword(user.password_hash, password);
  if (!isValid) {
    res.status(401).json({
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
        details: null,
      },
    });
    return;
  }

  const accessToken = signAccessToken(user.user_id, user.email);
  const refreshToken = signRefreshToken(user.user_id);

  setRefreshCookie(res, refreshToken);

  res.status(200).json({
    user: {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      created_at: user.created_at,
    },
    access_token: accessToken,
  });
});

authRouter.post("/auth/refresh", async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!token) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Missing refresh token",
        details: null,
      },
    });
    return;
  }

  const payload = verifyJwt(token);
  if (!payload || payload.type !== "refresh" || !payload.sub) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired refresh token",
        details: null,
      },
    });
    return;
  }

  const found = await pool.query(
    `SELECT user_id, name, email, is_active
     FROM users
     WHERE user_id = $1`,
    [payload.sub],
  );

  const user = found.rows[0];
  if (!user || !user.is_active) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "User account not found",
        details: null,
      },
    });
    return;
  }

  const accessToken = signAccessToken(user.user_id, user.email);
  res.status(200).json({ access_token: accessToken });
});

authRouter.post("/auth/logout", (_req, res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, { path: "/" });
  res.status(204).send();
});

authRouter.get("/auth/me", requireAuth, async (_req, res) => {
  const { userId } = res.locals.user as { userId: string };

  const found = await pool.query(
    `SELECT user_id, name, email, created_at
     FROM users
     WHERE user_id = $1 AND is_active = true`,
    [userId],
  );

  const user = found.rows[0];
  if (!user) {
    res.status(404).json({
      error: {
        code: "USER_NOT_FOUND",
        message: "User not found",
        details: null,
      },
    });
    return;
  }

  res.status(200).json({ user });
});
