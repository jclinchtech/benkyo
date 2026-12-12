import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  getActiveUserSession: vi.fn().mockResolvedValue(null),
}));

import { POST as checkoutPost } from "@/app/api/billing/checkout/route";
import { POST as flutterwaveWebhookPost } from "@/app/api/webhooks/flutterwave/route";
import { POST as paystackWebhookPost } from "@/app/api/webhooks/paystack/route";

describe("Financial & Webhook Security Boundaries", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("fails closed with 503 when Paystack or Flutterwave secrets are missing", async () => {
    delete process.env.PAYSTACK_SECRET_KEY;
    delete process.env.FLUTTERWAVE_WEBHOOK_HASH;

    const psRes = await paystackWebhookPost(
      new Request("http://localhost/api/webhooks/paystack", {
        method: "POST",
        body: "{}",
      })
    );
    expect(psRes.status).toBe(503);

    const flwRes = await flutterwaveWebhookPost(
      new Request("http://localhost/api/webhooks/flutterwave", {
        method: "POST",
        body: "{}",
      })
    );
    expect(flwRes.status).toBe(503);
  });

  it("rejects spoofed Paystack HMAC SHA-512 signatures and bad Flutterwave hashes with 401", async () => {
    process.env.PAYSTACK_SECRET_KEY = "sk_test_veronica_audit_key";
    process.env.FLUTTERWAVE_WEBHOOK_HASH = "flw_veronica_hash_123";

    const payload = JSON.stringify({
      event: "charge.success",
      data: { id: 101, reference: "BENKYO_FAKE", amount: 1500000, currency: "NGN" },
    });

    const spoofedPs = await paystackWebhookPost(
      new Request("http://localhost/api/webhooks/paystack", {
        method: "POST",
        headers: { "x-paystack-signature": "00".repeat(64) },
        body: payload,
      })
    );
    expect(spoofedPs.status).toBe(401);

    const spoofedFlw = await flutterwaveWebhookPost(
      new Request("http://localhost/api/webhooks/flutterwave", {
        method: "POST",
        headers: { "verif-hash": "wrong_hash" },
        body: payload,
      })
    );
    expect(spoofedFlw.status).toBe(401);
  });

  it("rejects invalid webhook payloads cleanly even when signature matches", async () => {
    const secret = "sk_test_veronica_audit_key";
    process.env.PAYSTACK_SECRET_KEY = secret;
    const badBody = JSON.stringify({ event: "", data: {} });
    const sig = crypto.createHmac("sha512", secret).update(badBody, "utf8").digest("hex");

    const res = await paystackWebhookPost(
      new Request("http://localhost/api/webhooks/paystack", {
        method: "POST",
        headers: { "x-paystack-signature": sig },
        body: badBody,
      })
    );
    expect(res.status).toBe(400);
  });

  it("disables new checkout while the programme is free", async () => {
    delete process.env.NEON_AUTH_BASE_URL;
    const res = await checkoutPost(
      new Request("http://localhost/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "paystack",
          productId: "full_course_60d",
          idempotencyKey: "12345678-test",
        }),
      })
    );
    expect(res.status).toBe(410);
  });
});
