import { beforeEach, describe, expect, it, vi } from "vitest";
import nodemailer from "nodemailer";
import { getEnv } from "@/lib/env";
import {
  normalizeNigerianPhone,
  parseAlertEmailRecipients,
  sendBulkSmsAlert,
  sendSmtpAlert,
} from "@/lib/alerts/notify";
import {
  buildQuotaPausedPayload,
  isGeminiQuotaError,
  recordQuotaUsage,
  triggerProviderQuotaExhaustion,
} from "@/lib/quota/monitor";

const mockCounters = new Map<string, { count: number; resetAt: Date }>();
const mockAuditInserts: Array<Record<string, unknown>> = [];

vi.mock("@/db", () => ({
  schema: {
    rateLimits: {
      key: "key",
      count: "count",
      resetAt: "reset_at",
    },
    auditLogs: {
      id: "id",
      actorId: "actor_id",
      action: "action",
      targetType: "target_type",
      targetId: "target_id",
      metadata: "metadata",
      createdAt: "created_at",
    },
  },
  getDb: () => ({
    insert: (table: { key?: string; actorId?: string }) => ({
      values: (val: Record<string, unknown>) => {
        if (table && "key" in table && typeof val.key === "string") {
          const key = val.key;
          const resetAt = val.resetAt instanceof Date ? val.resetAt : new Date(Date.now() + 60_000);
          return {
            onConflictDoUpdate: () => ({
              returning: async () => {
                const existing = mockCounters.get(key);
                const now = Date.now();
                const nextCount =
                  existing && existing.resetAt.getTime() > now ? existing.count + 1 : 1;
                const nextReset =
                  existing && existing.resetAt.getTime() > now ? existing.resetAt : resetAt;
                mockCounters.set(key, { count: nextCount, resetAt: nextReset });
                return [{ count: nextCount }];
              },
            }),
          };
        }
        mockAuditInserts.push(val);
        return Promise.resolve([val]);
      },
    }),
  }),
}));

describe("quota alerts and notifications", () => {
  beforeEach(() => {
    mockCounters.clear();
    mockAuditInserts.length = 0;
    vi.restoreAllMocks();
  });

  it("parses, merges, and deduplicates alert recipient emails plus primary contact email", () => {
    const parsed = parseAlertEmailRecipients(
      "One@example.com; two@example.com, one@example.com, invalid-email, three@example.com"
    );
    expect(parsed).toEqual(["one@example.com", "two@example.com", "three@example.com"]);

    expect(parseAlertEmailRecipients("two@example.com,three@example.com", "one@example.com")).toEqual([
      "two@example.com",
      "three@example.com",
      "one@example.com",
    ]);

    expect(parseAlertEmailRecipients("", "fallback@example.com")).toEqual([
      "fallback@example.com",
    ]);
  });

  it("normalizes Nigerian local and E.164 phone numbers cleanly", () => {
    expect(normalizeNigerianPhone("0803 123 4567")).toBe("2348031234567");
    expect(normalizeNigerianPhone("+234 803-123-4567")).toBe("2348031234567");
    expect(normalizeNigerianPhone("2348031234567")).toBe("2348031234567");
    expect(normalizeNigerianPhone("abc")).toBeNull();
  });

  it("sends BulkSMS Nigeria payload and records HTTP failure without throwing", async () => {
    const env = {
      ...getEnv(),
      ALERT_SMS_PHONE: "08031234567",
      BULKSMSNIGERIA_API_TOKEN: "test-token",
      BULKSMSNIGERIA_BASE_URL: "https://www.bulksmsnigeria.com/api/v2",
      BULKSMSNIGERIA_SENDER_ID: "BENKYO",
    };

    const okFetch = vi.fn(async () => new Response(JSON.stringify({ data: { status: "success" } }), { status: 200 }));
    const okRes = await sendBulkSmsAlert({
      message: "BENKYO Quota test",
      env,
      fetchImpl: okFetch as unknown as typeof fetch,
    });
    expect(okRes).toEqual({ status: "sent", recipientCount: 1 });
    expect(okFetch).toHaveBeenCalledWith(
      "https://www.bulksmsnigeria.com/api/v2/sms",
      expect.objectContaining({
        method: "POST",
      })
    );

    const failFetch = vi.fn(async () => new Response("error", { status: 502 }));
    const failRes = await sendBulkSmsAlert({
      message: "BENKYO Quota test",
      env,
      fetchImpl: failFetch as unknown as typeof fetch,
    });
    expect(failRes.status).toBe("failed");
    expect(failRes.error).toBe("BulkSMS HTTP 502");
  });

  it("sends SMTP alerts to configured recipients and records SMTP failures safely", async () => {
    const sendMail = vi.fn(async () => ({ messageId: "ok" }));
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail,
    } as unknown as ReturnType<typeof nodemailer.createTransport>);

    const env = {
      ...getEnv(),
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: 465,
      SMTP_SECURE: "true" as const,
      SMTP_USER: "alerts@example.com",
      SMTP_PASS: "secret-pass",
      MAIL_FROM_EMAIL: "alerts@example.com",
      MAIL_FROM_NAME: "BENKYO Alerts",
      ALERT_EMAILS: "a@example.com,b@example.com,c@example.com",
    };

    const res = await sendSmtpAlert({
      subject: "Test alert",
      text: "Body",
      env,
    });
    expect(res).toEqual({ status: "sent", recipientCount: 3 });
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "a@example.com, b@example.com, c@example.com",
      })
    );

    sendMail.mockRejectedValueOnce(new Error("SMTP auth error"));
    const failed = await sendSmtpAlert({ subject: "Test alert", text: "Body", env });
    expect(failed.status).toBe("failed");
    expect(failed.error).toBe("SMTP auth error");
  });

  it("detects Gemini 429 and RESOURCE_EXHAUSTED errors", () => {
    expect(isGeminiQuotaError({ status: 429 })).toBe(true);
    expect(isGeminiQuotaError({ code: "RESOURCE_EXHAUSTED" })).toBe(true);
    expect(isGeminiQuotaError(new Error("Quota exceeded for requests"))).toBe(true);
    expect(isGeminiQuotaError(new Error("Network timeout"))).toBe(false);
  });

  it("deduplicates 80% warning and 100% exhaustion pause alerts and preserves alternatives", async () => {
    const sendMail = vi.fn(async () => ({ messageId: "ok" }));
    vi.spyOn(nodemailer, "createTransport").mockReturnValue({
      sendMail,
    } as unknown as ReturnType<typeof nodemailer.createTransport>);

    const env = {
      ...getEnv(),
      DATABASE_URL: "postgresql://user:pass@localhost:5432/benkyo",
      AI_DAILY_QUOTA_LIMIT: 5,
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: 465,
      SMTP_SECURE: "true" as const,
      SMTP_USER: "alerts@example.com",
      SMTP_PASS: "secret",
      MAIL_FROM_EMAIL: "alerts@example.com",
      ALERT_EMAILS: "a@example.com,b@example.com,c@example.com",
    };

    for (let i = 1; i <= 3; i += 1) {
      const s = await recordQuotaUsage("ai", env);
      expect(s.paused).toBe(false);
      expect(s.thresholdCrossed).toBeNull();
    }

    // 4/5 = 80% -> emits warning alert once
    const at80 = await recordQuotaUsage("ai", env);
    expect(at80.paused).toBe(false);
    expect(at80.thresholdCrossed).toBe("80%");
    expect(mockAuditInserts).toHaveLength(1);
    expect(mockAuditInserts[0]?.action).toBe("quota.warning.80");

    // 5/5 = 100% -> pauses and emits exhaustion alert once
    const at100 = await recordQuotaUsage("ai", env);
    expect(at100.paused).toBe(true);
    expect(at100.thresholdCrossed).toBe("100%");
    expect(mockAuditInserts).toHaveLength(2);
    expect(mockAuditInserts[1]?.action).toBe("quota.exhausted.100");

    // Subsequent trigger in same window is deduplicated (no duplicate audit or email spam)
    await recordQuotaUsage("ai", env);
    await triggerProviderQuotaExhaustion("ai", "429 again", env);
    expect(mockAuditInserts).toHaveLength(2);
    expect(sendMail).toHaveBeenCalledTimes(2);

    const payload = buildQuotaPausedPayload("ai", at100.pausedUntil);
    expect(payload.quotaPaused).toBe(true);
    expect(payload.alternatives.length).toBeGreaterThanOrEqual(2);
  });
});
