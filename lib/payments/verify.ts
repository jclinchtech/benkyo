import crypto from "node:crypto";

/**
 * Payment webhook signature verification and entitlement safety helpers
 * for Paystack (HMAC SHA-512) and Flutterwave (timing-safe verif-hash).
 */

/** Verify Paystack webhook signature against the raw request body. */
export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | null,
  secretKey: string
): boolean {
  if (!signatureHeader || !secretKey) {
    return false;
  }

  const expectedHex = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expectedHex, "utf8");
  const actualBuf = Buffer.from(signatureHeader.trim().toLowerCase(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/** Verify Flutterwave webhook header using constant-time comparison. */
export function verifyFlutterwaveHash(
  verifHashHeader: string | null,
  expectedHash: string
): boolean {
  if (!verifHashHeader || !expectedHash) {
    return false;
  }

  const expectedBuf = Buffer.from(expectedHash, "utf8");
  const actualBuf = Buffer.from(verifHashHeader.trim(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Determine whether a learner can access a given curriculum day.
 * Signed-in learners can access all curriculum days without payment.
 * Parameters remain for compatibility with existing callers.
 */
export function canAccessCurriculumDay(
  dayNumber: number,
  _hasActiveEntitlement: boolean,
  _paywallEnabled = true
): boolean {
  void _hasActiveEntitlement;
  void _paywallEnabled;
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 365) {
    return false;
  }
  return true;
}

/** Format NGN minor units (kobo) as readable Naira display text. */
export function formatNgnFromKobo(amountKobo: number): string {
  const naira = Math.round(amountKobo / 100);
  return `NGN ${naira.toLocaleString("en-NG")}`;
}

/** Check that provider-verified transaction amount and currency match server product pricing. */
export function isVerifiedPaymentAmountValid(params: {
  expectedAmountMinor: number;
  expectedCurrency: string;
  verifiedAmountMinor: number;
  verifiedCurrency: string;
  providerStatus: string;
}): boolean {
  return (
    params.providerStatus.toLowerCase() === "success" &&
    params.verifiedCurrency.toUpperCase() === params.expectedCurrency.toUpperCase() &&
    params.verifiedAmountMinor >= params.expectedAmountMinor
  );
}
