import dotenv from "dotenv";
import path from "path";
import { z } from "zod";  // validation library

const rootEnvPath = path.resolve(import.meta.dirname, "../../../.env");
dotenv.config({ path: rootEnvPath });

const envSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(8000),
  API_V1_PREFIX: z.string().default("/api/v1"),
  PROJECT_NAME: z.string().default("AI-Powered Email Management Assistant"),

  SECRET_KEY: z.string().min(32),
  TOKEN_ENCRYPTION_KEY: z.string().default(""),

  FRONTEND_URL: z.string().default("http://localhost:3000"),
  BACKEND_URL: z.string().default("http://localhost:8000"),

  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),

  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  GOOGLE_REDIRECT_URI: z
    .string()
    .default("http://localhost:8000/api/v1/gmail/oauth/callback"),

  GEMINI_API_KEY: z.string().default(""),
  GEMINI_FAST_MODEL: z.string().default("gemini-3.8-flash"),
  GEMINI_PRO_MODEL: z.string().default("gemini-4-hydrogen"),
  GEMINI_EMBEDDING_MODEL: z.string().default("gemini-embedding-001"),
  GEMINI_EMBEDDING_DIMENSIONS: z.coerce.number().default(768),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid .env values:", result.error.issues);
  process.exit(1);
}

export const env = result.data;
