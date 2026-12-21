import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { authRouter } from "./routes/auth.route.js";
import { healthRouter } from "./routes/health.route.js";
import { jobsRouter } from "./routes/jobs.route.js";

export const app = express();

app.use(helmet());  // insert headers to prevent attacks like XSS, CSRF, etc.
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

app.use(env.API_V1_PREFIX, healthRouter);
app.use(env.API_V1_PREFIX, authRouter);
app.use(env.API_V1_PREFIX, jobsRouter);
