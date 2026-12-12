import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getEnv } from "@/lib/env";
import { settleVerifiedTransaction, verifyFlutterwaveTransaction } from "@/lib/payments/reconcile";
import { verifyFlutterwaveHash } from "@/lib/payments/verify";

const flutterwaveEventSchema = z.object({
  event: z.string().min(1),
  data: z.object({
    id: z.union([z.number(), z.string()]),
    tx_ref: z.string().min(1),
    amount: z.number().nonnegative(),
    currency: z.string().min(3),
    status: z.string().min(1),
  }),
});

/**
 * Flutterwave webhook entrypoint.
 * Validates verif-hash header in constant time, fails closed if DB/secret missing,
 * re-verifies transaction via Flutterwave API BEFORE persisting webhook_events dedup row,
 * and grants entitlement atomically.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const env = getEnv();
  if (!env.FLUTTERWAVE_WEBHOOK_HASH) {
    return NextResponse.json({ error: "Flutterwave not configured" }, { status: 503 });
  }

  const verifHash = request.headers.get("verif-hash");
  if (!verifyFlutterwaveHash(verifHash, env.FLUTTERWAVE_WEBHOOK_HASH)) {
    return NextResponse.json({ error: "Invalid webhook hash" }, { status: 401 });
  }

  const rawBody = await request.text();
  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Malformed JSON payload" }, { status: 400 });
  }

  const event = flutterwaveEventSchema.safeParse(parsedBody);
  if (!event.success) {
    return NextResponse.json({ error: "Invalid webhook schema" }, { status: 400 });
  }

  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const db = getDb();
  const payloadHash = crypto.createHash("sha256").update(rawBody, "utf8").digest("hex");
  const providerEventId = `${event.data.event}:${event.data.data.id}`;

  const [existingEvent] = await db
    .select({ id: schema.webhookEvents.id })
    .from(schema.webhookEvents)
    .where(
      and(
        eq(schema.webhookEvents.provider, "flutterwave"),
        eq(schema.webhookEvents.providerEventId, providerEventId)
      )
    )
    .limit(1);

  if (existingEvent) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  if (event.data.event === "charge.completed") {
    const verified = await verifyFlutterwaveTransaction(String(event.data.data.id));
    if (!verified) {
      return NextResponse.json(
        { error: "Unable to verify transaction with Flutterwave API" },
        { status: 502 }
      );
    }

    await settleVerifiedTransaction({
      reference: verified.reference || event.data.data.tx_ref,
      expectedProvider: "flutterwave",
      verifiedAmountMinor: verified.verifiedAmountMinor,
      verifiedCurrency: verified.verifiedCurrency,
      providerStatus: verified.providerStatus,
      rawPayload: verified.rawPayload,
    });
  }

  await db
    .insert(schema.webhookEvents)
    .values({
      provider: "flutterwave",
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
    txRef: event.data.data.tx_ref,
  });
}
