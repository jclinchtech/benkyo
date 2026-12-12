import { sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getEnv } from "@/lib/env";

interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  resetSeconds: number;
}

/**
 * Shared fixed-window rate limiter backed by Upstash Redis REST when configured,
 * or Neon Postgres (`rate_limits`) across serverless instances.
 * Never silently resets per-process in production: fails closed if persistence fails.
 */
export async function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowSeconds = 600
): Promise<RateLimitResult> {
  const env = getEnv();

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const base = env.UPSTASH_REDIS_REST_URL.replace(/\/$/, "");
      const headers = {
        Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`,
        "Content-Type": "application/json",
      };
      const pipeRes = await fetch(`${base}/pipeline`, {
        method: "POST",
        headers,
        body: JSON.stringify([
          ["INCR", key],
          ["TTL", key],
        ]),
        cache: "no-store",
      });
      if (pipeRes.ok) {
        const pipeData = (await pipeRes.json()) as Array<{ result?: number }>;
        const count = Number(pipeData[0]?.result ?? 1);
        const ttl = Number(pipeData[1]?.result ?? -1);
        if (ttl < 0) {
          const expireRes = await fetch(`${base}/expire/${encodeURIComponent(key)}/${windowSeconds}`, {
            method: "POST",
            headers,
            cache: "no-store",
          });
          if (!expireRes.ok) {
            throw new Error("Failed to set Redis rate-limit TTL");
          }
        }
        return {
          allowed: count <= maxRequests,
          count,
          remaining: Math.max(0, maxRequests - count),
          resetSeconds: ttl > 0 ? ttl : windowSeconds,
        };
      }
    } catch {
      // Fall through cleanly to Neon Postgres shared rate_limits table.
    }
  }

  if (!process.env.DATABASE_URL) {
    return {
      allowed: false,
      count: maxRequests + 1,
      remaining: 0,
      resetSeconds: windowSeconds,
    };
  }

  try {
    const db = getDb();
    const nextResetAt = new Date(Date.now() + windowSeconds * 1000);
    const rows = await db
      .insert(schema.rateLimits)
      .values({
        key,
        count: 1,
        resetAt: nextResetAt,
      })
      .onConflictDoUpdate({
        target: schema.rateLimits.key,
        set: {
          count: sql`CASE WHEN ${schema.rateLimits.resetAt} <= now() THEN 1 ELSE ${schema.rateLimits.count} + 1 END`,
          resetAt: sql`CASE WHEN ${schema.rateLimits.resetAt} <= now() THEN ${nextResetAt} ELSE ${schema.rateLimits.resetAt} END`,
        },
      })
      .returning({
        count: schema.rateLimits.count,
        resetAt: schema.rateLimits.resetAt,
      });

    const row = rows[0];
    const count = Number(row?.count ?? maxRequests + 1);
    const resetSeconds = row?.resetAt
      ? Math.max(1, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000))
      : windowSeconds;

    return {
      allowed: count <= maxRequests,
      count,
      remaining: Math.max(0, maxRequests - count),
      resetSeconds,
    };
  } catch {
    return {
      allowed: false,
      count: maxRequests + 1,
      remaining: 0,
      resetSeconds: windowSeconds,
    };
  }
}
