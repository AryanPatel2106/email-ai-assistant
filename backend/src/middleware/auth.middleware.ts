import type { NextFunction, Request, Response } from "express";
import { verifyJwt } from "../utils/auth.js";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Missing access token",
        details: null,
      },
    });
    return;
  }

  const token = authHeader.slice(7);
  const payload = verifyJwt(token);

  if (!payload || payload.type !== "access" || !payload.sub) {
    res.status(401).json({
      error: {
        code: "UNAUTHORIZED",
        message: "Invalid or expired access token",
        details: null,
      },
    });
    return;
  }

  res.locals.user = {
    userId: payload.sub,
    email: payload.email || "",
  };

  next();
}
