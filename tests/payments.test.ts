import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { canAccessLearningDay } from "@/lib/learning-access";
import {
  canAccessCurriculumDay,
  formatNgnFromKobo,
  isVerifiedPaymentAmountValid,
  verifyFlutterwaveHash,
  verifyPaystackSignature,
} from "@/lib/payments/verify";

describe("lib/payments/verify", () => {
  it("limits guests to two days regardless of the launch paywall setting", () => {
    expect(canAccessLearningDay(1, false, false, true)).toBe(true);
    expect(canAccessLearningDay(2, false, false, false)).toBe(true);
    expect(canAccessLearningDay(3, false, false, false)).toBe(false);
    expect(canAccessLearningDay(60, false, true, false)).toBe(false);
    expect(canAccessLearningDay(6, true, false, true)).toBe(true);
    expect(canAccessLearningDay(7, true, false, true)).toBe(true);
    expect(canAccessLearningDay(7, true, true, true)).toBe(true);
    expect(canAccessLearningDay(7, true, false, false)).toBe(true);
  });
  it("validates Paystack HMAC SHA-512 webhook signatures strictly", () => {
    const secret = "sk_test_super_secret";
    const body = JSON.stringify({ event: "charge.success", data: { reference: "ref-1" } });
    const sig = crypto.createHmac("sha512", secret).update(body, "utf8").digest("hex");

    expect(verifyPaystackSignature(body, sig, secret)).toBe(true);
    expect(verifyPaystackSignature(body, "invalid_signature", secret)).toBe(false);
    expect(verifyPaystackSignature(body, null, secret)).toBe(false);
  });

  it("validates Flutterwave verif-hash header in constant time", () => {
    expect(verifyFlutterwaveHash("my-flw-hash", "my-flw-hash")).toBe(true);
    expect(verifyFlutterwaveHash("wrong-hash", "my-flw-hash")).toBe(false);
    expect(verifyFlutterwaveHash(null, "my-flw-hash")).toBe(false);
  });

  it("enforces Module 1 free tier (Days 1-6), entitlement gating, and launch promo flag", () => {
    expect(canAccessCurriculumDay(1, false)).toBe(true);
    expect(canAccessCurriculumDay(6, false)).toBe(true);
    expect(canAccessCurriculumDay(7, false)).toBe(true);
    expect(canAccessCurriculumDay(7, false, false)).toBe(true);
    expect(canAccessCurriculumDay(60, false, false)).toBe(true);
    expect(canAccessCurriculumDay(7, true, true)).toBe(true);
    expect(canAccessCurriculumDay(60, true, true)).toBe(true);
    expect(canAccessCurriculumDay(61, true, false)).toBe(true);
    expect(canAccessCurriculumDay(366, true, false)).toBe(false);
    expect(formatNgnFromKobo(1_500_000)).toBe("NGN 15,000");
  });

  it("rejects mismatched amounts or currencies during payment verification", () => {
    expect(
      isVerifiedPaymentAmountValid({
        expectedAmountMinor: 1_500_000,
        expectedCurrency: "NGN",
        verifiedAmountMinor: 1_500_000,
        verifiedCurrency: "NGN",
        providerStatus: "success",
      })
    ).toBe(true);

    expect(
      isVerifiedPaymentAmountValid({
        expectedAmountMinor: 1_500_000,
        expectedCurrency: "NGN",
        verifiedAmountMinor: 100,
        verifiedCurrency: "NGN",
        providerStatus: "success",
      })
    ).toBe(false);

    expect(
      isVerifiedPaymentAmountValid({
        expectedAmountMinor: 1_500_000,
        expectedCurrency: "NGN",
        verifiedAmountMinor: 1_500_000,
        verifiedCurrency: "USD",
        providerStatus: "success",
      })
    ).toBe(false);
  });
});
