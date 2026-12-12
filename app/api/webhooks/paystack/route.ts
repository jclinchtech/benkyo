import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getEnv } from "@/lib/env";
import { settleVerifiedTransaction, verifyPaystackTransaction } from "@/lib/payments/reconcile";
import { verifyPaystackSignature } from "@/lib/payments/verify";

const paystackEventSchema = z.object({
  event: z.string().min(1),
  data: z.object({
    id: z.union([z.number(), z.string()]).optional(),
    reference: z.string().min(1),
    amount: z.number().int().nonnegative(),
    currency: z.string().min(3),
    status: z.string().optional(),
  }),
});

/**
 * Paystack webhook entrypoint.
 * Verifies x-paystack-signature on raw body, fails closed if DB/secret missing,
 * re-verifies transaction via Paystack API BEFORE persisting webhook_events dedup row,
 * and grants entitlement atomically.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const env = getEnv();
  if (!env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: "Paystack not configured" }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");

  if (!verifyPaystackSignature(rawBody, signature, env.PAYSTACK_SECRET_KEY)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const event = paystackEventSchema.safeParse(parsedBody);
  if (!event.success) {
    return NextResponse.json({ error: "Invalid webhook schema" }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const db = getDb();
  const payloadHash = crypto.createHash("sha256").update(rawBody, "utf8").digest("hex");
  const providerEventId = `${event.data.event}:${event.data.data.id ?? event.data.data.reference}`;

  const [existingEvent] = await db
    .select({ id: schema.webhookEvents.id })
    .from(schema.webhookEvents)
    .where(
      and(
        eq(schema.webhookEvents.provider, "paystack"),
        eq(schema.webhookEvents.providerEventId, providerEventId)
      )
    )
    .limit(1);

  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.data.event === "charge.success") {
    const verified = await verifyPaystackTransaction(event.data.data.reference);
    if (!verified) {
      return NextResponse.json(
        { error: "Unable to verify transaction with Paystack API" },
        { status: 502 }
      );
    }

    await settleVerifiedTransaction({
      reference: verified.reference,
      expectedProvider: "paystack",
      verifiedAmountMinor: verified.verifiedAmountMinor,
      verifiedCurrency: verified.verifiedCurrency,
      providerStatus: verified.providerStatus,
      rawPayload: verified.rawPayload,
    });
  }

  await db
    .insert(schema.webhookEvents)
    .values({
      provider: "paystack",
      providerEventId,
      signatureValid: true,
      payloadHash,
    })
    .onConflictDoNothing({
      target: [schema.webhookEvents.provider, schema.webhookEvents.providerEventId],
    });

  return NextResponse.json({
    received: true,
    event: event.data.event,
    reference: event.data.data.reference,
  });
}
