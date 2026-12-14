import { z } from "zod";

/**
 * Server-side environment schema covering Neon primitives (Postgres, Auth,
 * Object Storage, Functions, Realtime) plus payment/AI integrations.
 * Validated on demand so static build steps do not fail before secrets exist.
 */
const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_URL_UNPOOLED: z.string().min(1).optional(),
  NEON_BRANCH: z.string().min(1).optional(),
  NEON_BRANCH_ID: z.string().min(1).optional(),
  NEON_FUNCTION_HOST_SUFFIX: z.string().min(1).optional(),
  NEON_AUTH_BASE_URL: z.string().url().optional(),
  NEON_AUTH_JWKS_URL: z.string().url().optional(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32).optional(),
  NEON_REALTIME_URL: z.string().min(1).optional(),
  NEON_REALTIME_SECRET: z.string().min(1).optional(),
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_REGION: z.string().min(1).optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1).optional(),
  AZURE_SPEECH_KEY: z.string().min(1).optional(),
  AZURE_SPEECH_REGION: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  GEMINI_TTS_MODEL: z.string().min(1).default("gemini-3.8-flash-tts"),
  PAYSTACK_SECRET_KEY: z.string().min(1).optional(),
  FLUTTERWAVE_SECRET_KEY: z.string().min(1).optional(),
  FLUTTERWAVE_WEBHOOK_HASH: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  WORKER_AUTH_SECRET: z.string().min(16).optional(),
  WORKER_URL: z.string().url().optional(),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_SECURE: z.enum(["true", "false"]).optional(),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  MAIL_FROM_EMAIL: z.string().min(1).optional(),
  MAIL_FROM_NAME: z.string().min(1).optional(),
  CONTACT_TO_EMAIL: z.string().min(1).optional(),
  CONTACT_REPLY_TO: z.string().min(1).optional(),
  ALERT_EMAILS: z.string().optional(),
  ALERT_SMS_PHONE: z.string().optional(),
  BULKSMSNIGERIA_API_TOKEN: z.string().min(1).optional(),
  BULKSMSNIGERIA_BASE_URL: z.string().url().optional(),
  BULKSMSNIGERIA_SENDER_ID: z.string().min(1).optional(),
  AI_DAILY_QUOTA_LIMIT: z.coerce.number().int().positive().optional(),
  VOICE_DAILY_QUOTA_LIMIT: z.coerce.number().int().positive().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Parse and return validated environment variables. */
export function getEnv(): ServerEnv {
  return serverEnvSchema.parse(process.env);
}

/** Fail closed when a required runtime secret is absent. */
export function requireEnvKey<K extends keyof ServerEnv>(key: K): NonNullable<ServerEnv[K]> {
  const env = getEnv();
  const value = env[key];
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${String(key)}`);
  }
  return value as NonNullable<ServerEnv[K]>;
}
