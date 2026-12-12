import { and, eq, ne } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { getEnv } from "@/lib/env";
import { isVerifiedPaymentAmountValid } from "@/lib/payments/verify";

export interface ProviderVerificationResult {
  ok: boolean;
  providerStatus: string;
  verifiedAmountMinor: number;
  verifiedCurrency: string;
  reference: string;
  rawPayload: Record<string, unknown>;
}

/** Verify a Paystack transaction via server-to-server REST API. */
export async function verifyPaystackTransaction(
  reference: string
): Promise<ProviderVerificationResult | null> {
  const env = getEnv();
  if (!env.PAYSTACK_SECRET_KEY) return null;

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) return null;
  const json = (await response.json()) as {
    status?: boolean;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      reference?: string;
    } & Record<string, unknown>;
  };

  if (!json.status || !json.data) return null;
  return {
    ok: true,
    providerStatus: String(json.data.status ?? "failed"),
    verifiedAmountMinor: Math.round(Number(json.data.amount ?? 0)),
    verifiedCurrency: String(json.data.currency ?? "NGN"),
    reference: String(json.data.reference ?? reference),
    rawPayload: json.data,
  };
}

/** Verify a Flutterwave transaction via server-to-server REST API (converting NGN major units to kobo). */
export async function verifyFlutterwaveTransaction(
  transactionId: string
): Promise<ProviderVerificationResult | null> {
  const env = getEnv();
  if (!env.FLUTTERWAVE_SECRET_KEY) return null;

  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
    {
      headers: {
        Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}`,
      },
      cache: "no-store",
    }
  );

  if (!response.ok) return null;
  const json = (await response.json()) as {
    status?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      tx_ref?: string;
    } & Record<string, unknown>;
  };

  if (json.status !== "success" || !json.data) return null;
  const providerStatus =
    json.data.status?.toLowerCase() === "successful" ? "success" : String(json.data.status ?? "");

  return {
    ok: true,
    providerStatus,
    verifiedAmountMinor: Math.round(Number(json.data.amount ?? 0) * 100),
    verifiedCurrency: String(json.data.currency ?? "NGN"),
    reference: String(json.data.tx_ref ?? ""),
    rawPayload: json.data,
  };
}

/**
 * Atomically settle a verified payment transaction and grant active full_programme entitlement
 * only when verified provider amount and currency match server transaction expectations.
 */
export async function settleVerifiedTransaction(params: {
  reference: string;
  expectedProvider?: "paystack" | "flutterwave";
  verifiedAmountMinor: number;
  verifiedCurrency: string;
  providerStatus: string;
  rawPayload: Record<string, unknown>;
}): Promise<{ settled: boolean; reason?: string; alreadySettled?: boolean }> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [txRow] = await tx
      .select({
        id: schema.paymentTransactions.id,
        userId: schema.paymentTransactions.userId,
        provider: schema.paymentTransactions.provider,
        amountMinor: schema.paymentTransactions.amountMinor,
        currency: schema.paymentTransactions.currency,
        status: schema.paymentTransactions.status,
      })
      .from(schema.paymentTransactions)
      .where(eq(schema.paymentTransactions.reference, params.reference))
      .limit(1);

    if (!txRow) {
      return { settled: false, reason: "Transaction reference not found" };
    }

    if (params.expectedProvider && txRow.provider !== params.expectedProvider) {
      return { settled: false, reason: "Payment provider mismatch" };
    }

    if (txRow.status === "verified") {
      return { settled: true, alreadySettled: true };
    }

    const amountValid = isVerifiedPaymentAmountValid({
      expectedAmountMinor: txRow.amountMinor,
      expectedCurrency: txRow.currency,
      verifiedAmountMinor: params.verifiedAmountMinor,
      verifiedCurrency: params.verifiedCurrency,
      providerStatus: params.providerStatus,
    });

    if (!amountValid) {
      await tx.insert(schema.auditLogs).values({
        actorId: txRow.userId,
        action: "billing.verification_rejected",
        targetType: "payment_transaction",
        targetId: txRow.id,
        metadata: {
          reference: params.reference,
          expectedAmountMinor: txRow.amountMinor,
          verifiedAmountMinor: params.verifiedAmountMinor,
          expectedCurrency: txRow.currency,
          verifiedCurrency: params.verifiedCurrency,
          providerStatus: params.providerStatus,
        },
      });
      return { settled: false, reason: "Verified amount, currency, or status mismatch" };
    }

    const now = new Date();
    const updatedRows = await tx
      .update(schema.paymentTransactions)
      .set({
        status: "verified",
        verifiedAt: now,
        providerPayload: params.rawPayload,
      })
      .where(
        and(
          eq(schema.paymentTransactions.id, txRow.id),
          ne(schema.paymentTransactions.status, "verified")
        )
      )
      .returning({ id: schema.paymentTransactions.id });

    if (updatedRows.length === 0) {
      return { settled: true, alreadySettled: true };
    }

    await tx
      .insert(schema.userEntitlements)
      .values({
        id: `ent_${txRow.id}`,
        userId: txRow.userId,
        scope: "full_programme",
        sourceTransactionId: txRow.id,
        status: "active",
        grantedAt: now,
      })
      .onConflictDoNothing({ target: schema.userEntitlements.id });

    await tx.insert(schema.auditLogs).values({
      actorId: txRow.userId,
      action: "billing.entitlement_granted",
      targetType: "user_entitlement",
      targetId: `ent_${txRow.id}`,
      metadata: {
        reference: params.reference,
        amountMinor: txRow.amountMinor,
        currency: txRow.currency,
      },
    });

    return { settled: true };
  });
}
