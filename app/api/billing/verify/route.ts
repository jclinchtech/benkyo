import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import {
  settleVerifiedTransaction,
  verifyFlutterwaveTransaction,
  verifyPaystackTransaction,
} from "@/lib/payments/reconcile";

/**
 * Callback reconciliation endpoint (?provider=paystack|flutterwave&reference=...&transaction_id=...).
 * Verifies transaction status and exact NGN amount/currency server-side before redirecting.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const provider = url.searchParams.get("provider");
  const reference = url.searchParams.get("reference") ?? url.searchParams.get("tx_ref");
  const transactionId = url.searchParams.get("transaction_id");
  const env = getEnv();

  if (provider !== "paystack" && provider !== "flutterwave") {
    return NextResponse.json({ error: "Invalid payment provider" }, { status: 400 });
  }

  const verification =
    provider === "paystack" && reference
      ? await verifyPaystackTransaction(reference)
      : provider === "flutterwave" && transactionId
        ? await verifyFlutterwaveTransaction(transactionId)
        : null;

  if (!verification) {
    return NextResponse.redirect(new URL("/billing?status=verify_failed", env.NEXT_PUBLIC_APP_URL));
  }

  const settled = await settleVerifiedTransaction({
    reference: verification.reference,
    expectedProvider: provider,
    verifiedAmountMinor: verification.verifiedAmountMinor,
    verifiedCurrency: verification.verifiedCurrency,
    providerStatus: verification.providerStatus,
    rawPayload: verification.rawPayload,
  });

  if (!settled.settled) {
    return NextResponse.redirect(new URL("/billing?status=rejected", env.NEXT_PUBLIC_APP_URL));
  }

  return NextResponse.redirect(new URL("/learn?unlocked=1", env.NEXT_PUBLIC_APP_URL));
}
