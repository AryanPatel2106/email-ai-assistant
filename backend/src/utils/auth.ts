import argon2 from "argon2";  // used for password hashing & verification
import jwt from "jsonwebtoken";  // used for signing & verifying JWT tokens
import { env } from "../config/env.js";

export type JwtPayload = {
  sub: string;
  email?: string;
  type: "access" | "refresh";
};

export async function hashPassword(password: string) {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string) {
  return argon2.verify(hash, password);
}

export function signAccessToken(userId: string, email: string) {
  return jwt.sign({ sub: userId, email, type: "access" }, env.SECRET_KEY, {
    expiresIn: "15m",
  });
}

export function signRefreshToken(userId: string) {
  return jwt.sign({ sub: userId, type: "refresh" }, env.SECRET_KEY, {
    expiresIn: "7d",
  });
}

export function verifyJwt(token: string) {
  try {
    const decoded = jwt.verify(token, env.SECRET_KEY);
    if (typeof decoded === "string") {
      return null;
    }
    return decoded as JwtPayload;
  } catch (err) {
    return null;
  }
}
