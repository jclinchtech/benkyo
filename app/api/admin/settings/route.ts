import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";

const updateSettingsSchema = z.object({
  paywallEnabled: z.boolean(),
  launchPromoLabel: z.string().trim().min(3).max(140),
  priceNgnNaira: z.number().int().min(0).max(5_000_000),
  productActive: z.boolean(),
});

/**
 * Admin-only endpoint to toggle the launch-free paywall feature flag
 * and configure authoritative NGN pricing in Neon PostgreSQL.
 */
export async function PATCH(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.accountStatus !== "active" || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings parameters" }, { status: 400 });
  }

  const { paywallEnabled, launchPromoLabel, priceNgnNaira, productActive } = parsed.data;
  const priceNgnKobo = priceNgnNaira * 100;
  const now = new Date();
  const db = getDb();

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.platformSettings)
      .values({
        key: "billing_policy",
        paywallEnabled,
        launchPromoLabel,
        updatedByUserId: session.userId,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.platformSettings.key,
        set: {
          paywallEnabled,
          launchPromoLabel,
          updatedByUserId: session.userId,
          updatedAt: now,
        },
      });

    await tx
      .insert(schema.products)
      .values({
        id: "full_course_60d",
        title: "BENKYO Shimatsu - Full 60-Day Japanese Programme (Days 7-60)",
        priceNgnKobo,
        priceUsdCents: 0,
        isActive: productActive,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.products.id,
        set: {
          priceNgnKobo,
          isActive: productActive,
          updatedAt: now,
        },
      });

    await tx.insert(schema.auditLogs).values({
      actorId: session.userId,
      action: "admin.billing_policy.updated",
      targetType: "platform_settings",
      targetId: "billing_policy",
      metadata: {
        paywallEnabled,
        launchPromoLabel,
        priceNgnKobo,
        productActive,
      },
    });
  });

  return NextResponse.json({
    ok: true,
    policy: {
      paywallEnabled,
      launchPromoLabel,
      updatedAt: now.toISOString(),
    },
    product: {
      id: "full_course_60d",
      priceNgnKobo,
      isActive: productActive,
    },
  });
}
