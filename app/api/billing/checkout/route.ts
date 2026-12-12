import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { canAccessCurriculumDay } from "@/lib/payments/verify";

const checkoutRequestSchema = z.object({
  provider: z.enum(["paystack", "flutterwave"]),
  productId: z.string().min(1).max(64).default("full_course_60d"),
  idempotencyKey: z.string().min(8).max(120),
});

/**
 * Authoritative NGN Checkout initialization endpoint.
 * Never reads client-supplied prices; uses Neon `products.price_ngn_kobo` only.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (canAccessCurriculumDay(60, false, true)) {
    return NextResponse.json({ error: "The programme is free; checkout is unavailable." }, { status: 410 });
  }
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required before checkout" }, { status: 401 });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is not eligible for billing" }, { status: 403 });
  }
  if (session.hasActiveEntitlement) {
    return NextResponse.json({ error: "Full programme is already unlocked" }, { status: 409 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid checkout parameters" }, { status: 400 });
  }

  const { provider, productId, idempotencyKey } = parsed.data;
  const env = getEnv();

  if (provider === "paystack" && !env.PAYSTACK_SECRET_KEY) {
    return NextResponse.json({ error: "Paystack secret key is not configured" }, { status: 503 });
  }
  if (provider === "flutterwave" && !env.FLUTTERWAVE_SECRET_KEY) {
    return NextResponse.json({ error: "Flutterwave secret key is not configured" }, { status: 503 });
  }

  const db = getDb();
  const [product] = await db
    .select({
      id: schema.products.id,
      title: schema.products.title,
      priceNgnKobo: schema.products.priceNgnKobo,
      isActive: schema.products.isActive,
    })
    .from(schema.products)
    .where(eq(schema.products.id, productId))
    .limit(1);

  if (!product || !product.isActive || product.priceNgnKobo <= 0) {
    return NextResponse.json({ error: "Selected NGN product is unavailable" }, { status: 400 });
  }

  // Enforce user-scoped idempotent transaction creation
  const [existingTx] = await db
    .select({
      id: schema.paymentTransactions.id,
      userId: schema.paymentTransactions.userId,
      productId: schema.paymentTransactions.productId,
      provider: schema.paymentTransactions.provider,
      reference: schema.paymentTransactions.reference,
      amountMinor: schema.paymentTransactions.amountMinor,
      currency: schema.paymentTransactions.currency,
      status: schema.paymentTransactions.status,
    })
    .from(schema.paymentTransactions)
    .where(eq(schema.paymentTransactions.idempotencyKey, idempotencyKey))
    .limit(1);

  if (existingTx) {
    if (
      existingTx.userId !== session.userId ||
      existingTx.provider !== provider ||
      existingTx.productId !== product.id ||
      existingTx.status !== "pending"
    ) {
      return NextResponse.json(
        { error: "Idempotency key belongs to a different or completed transaction" },
        { status: 409 }
      );
    }
  }

  const effectiveAmountMinor = existingTx?.amountMinor ?? product.priceNgnKobo;
  const txId = existingTx?.id ?? `tx_${crypto.randomUUID()}`;
  const reference =
    existingTx?.reference ?? `BENKYO_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  if (!existingTx) {
    await db.insert(schema.paymentTransactions).values({
      id: txId,
      userId: session.userId,
      productId: product.id,
      provider,
      reference,
      idempotencyKey,
      amountMinor: effectiveAmountMinor,
      currency: "NGN",
      status: "pending",
    });
  }

  const callbackUrl = `${env.NEXT_PUBLIC_APP_URL}/api/billing/verify?provider=${provider}&reference=${encodeURIComponent(reference)}`;

  if (provider === "paystack") {
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: session.email,
        amount: effectiveAmountMinor,
        currency: "NGN",
        reference,
        callback_url: callbackUrl,
        metadata: {
          productId: product.id,
          userId: session.userId,
        },
      }),
    });

    const data = (await res.json()) as {
      status?: boolean;
      data?: { authorization_url?: string };
      message?: string;
    };
    if (!res.ok || !data.status || !data.data?.authorization_url) {
      return NextResponse.json(
        { error: data.message ?? "Paystack initialization failed" },
        { status: 502 }
      );
    }

    return NextResponse.json({
      provider,
      reference,
      amountMinor: effectiveAmountMinor,
      currency: "NGN",
      authorizationUrl: data.data.authorization_url,
    });
  }

  const amountNaira = Number((effectiveAmountMinor / 100).toFixed(2));
  const flwRes = await fetch("https://api.flutterwave.com/v3/payments", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.FLUTTERWAVE_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      tx_ref: reference,
      amount: amountNaira,
      currency: "NGN",
      redirect_url: callbackUrl,
      customer: {
        email: session.email,
        name: session.name,
      },
      customizations: {
        title: product.title,
      },
    }),
  });

  const flwData = (await flwRes.json()) as {
    status?: string;
    data?: { link?: string };
    message?: string;
  };
  if (!flwRes.ok || flwData.status !== "success" || !flwData.data?.link) {
    return NextResponse.json(
      { error: flwData.message ?? "Flutterwave initialization failed" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    provider,
    reference,
    amountMinor: effectiveAmountMinor,
    currency: "NGN",
    authorizationUrl: flwData.data.link,
  });
}
