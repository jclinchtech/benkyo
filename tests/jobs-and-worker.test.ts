import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyBearerSecret } from "@/lib/auth/bearer";

const mocks = vi.hoisted(() => ({
  runScheduledRetentionPurge: vi.fn(),
}));

vi.mock("@/lib/jobs/retention-purge", () => ({
  runScheduledRetentionPurge: mocks.runScheduledRetentionPurge,
}));

import { GET, POST } from "@/app/api/jobs/retention-purge/route";
import { triggerWorkerBatchTts } from "@/lib/worker/client";

describe("scheduled retention purge & worker binding client", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetAllMocks();
    process.env = { ...originalEnv };
    mocks.runScheduledRetentionPurge.mockResolvedValue({
      purgedVoices: 2,
      anonymizedUsers: 1,
    });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("verifies bearer secrets fail-closed in constant time", () => {
    expect(verifyBearerSecret("Bearer abc", undefined)).toBe("missing_config");
    expect(verifyBearerSecret("Bearer short", "short")).toBe("missing_config");
    expect(verifyBearerSecret(null, "very-strong-cron-secret-value-123")).toBe("unauthorized");
    expect(verifyBearerSecret("Bearer wrong-secret-value", "very-strong-cron-secret-value-123")).toBe(
      "unauthorized"
    );
    expect(
      verifyBearerSecret("Bearer very-strong-cron-secret-value-123", "very-strong-cron-secret-value-123")
    ).toBe("authorized");
  });

  it("rejects scheduled retention purge when CRON_SECRET is missing or mismatched", async () => {
    delete process.env.CRON_SECRET;
    const missingRes = await POST(new Request("http://localhost/api/jobs/retention-purge", { method: "POST" }));
    expect(missingRes.status).toBe(503);

    process.env.CRON_SECRET = "prod-cron-secret-at-least-32-chars!!";
    const badRes = await GET(
      new Request("http://localhost/api/jobs/retention-purge", {
        method: "GET",
        headers: { authorization: "Bearer wrong-token" },
      })
    );
    expect(badRes.status).toBe(401);
    expect(mocks.runScheduledRetentionPurge).not.toHaveBeenCalled();

    const okRes = await POST(
      new Request("http://localhost/api/jobs/retention-purge", {
        method: "POST",
        headers: { authorization: "Bearer prod-cron-secret-at-least-32-chars!!" },
      })
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, purgedVoices: 2, anonymizedUsers: 1 });
  });

  it("calls the internal WORKER_URL service binding with Authorization header", async () => {
    delete process.env.WORKER_URL;
    await expect(triggerWorkerBatchTts({ startDay: 1, endDay: 6 })).rejects.toThrow(
      "WORKER_URL binding"
    );

    process.env.WORKER_URL = "http://worker.internal:3000";
    process.env.WORKER_AUTH_SECRET = "worker-shared-secret-32-chars-minimum";

    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true, job: "batch-tts" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchSpy);

    const result = await triggerWorkerBatchTts({ startDay: 1, endDay: 6 });
    expect(result).toEqual({ ok: true, status: 200, body: { ok: true, job: "batch-tts" } });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0] as [URL, RequestInit];
    expect(calledUrl.toString()).toBe("http://worker.internal:3000/jobs/batch-tts");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer worker-shared-secret-32-chars-minimum"
    );
  });
});
