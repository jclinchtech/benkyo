import { and, eq, gt, isNull, or } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb, schema } from "@/db";
import { getNeonAuth } from "@/lib/auth/server";
import { hasVisitorPreviewed, recordFunnelEvent } from "@/lib/funnel";
import { readExistingSignedVisitorId } from "@/lib/guest-allowance";
import { normalizeRole, type AppRole } from "@/lib/auth/roles";

export type { AppRole } from "@/lib/auth/roles";

export interface AppSession {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  accountStatus: string;
  placementDay: number;
  hasActiveEntitlement: boolean;
  hasCompletedOnboarding: boolean;
}

/**
 * Resolve the authenticated Neon Auth user, sync durable profile state into public.users,
 * bind any prior guest onboarding telemetry cookie, enforce Account Lifecycle policy,
 * and resolve active entitlements.
 */
export async function getActiveUserSession(): Promise<AppSession | null> {
  if (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET) {
    return null;
  }

  let authUser:
    | {
        id: string;
        email: string;
        name?: string | null;
        emailVerified?: boolean;
        image?: string | null;
      }
    | undefined;

  try {
    const { data: session } = await getNeonAuth().getSession();
    authUser = session?.user;
  } catch {
    return null;
  }

  if (!authUser?.id || !authUser.email) {
    return null;
  }

  if (!process.env.DATABASE_URL) {
    return {
      userId: authUser.id,
      email: authUser.email,
      name: authUser.name?.trim() || authUser.email.split("@")[0] || "Learner",
      role: "learner",
      accountStatus: "active",
      placementDay: 1,
      hasActiveEntitlement: false,
      hasCompletedOnboarding: false,
    };
  }

  const db = getDb();
  const displayName = authUser.name?.trim() || authUser.email.split("@")[0] || "Learner";

  const [existing] = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      accountStatus: schema.users.accountStatus,
      placementDay: schema.users.placementDay,
    })
    .from(schema.users)
    .where(
      authUser.emailVerified === true
        ? or(eq(schema.users.id, authUser.id), eq(schema.users.email, authUser.email))
        : eq(schema.users.id, authUser.id)
    )
    .limit(1);

  let effectiveRole: AppRole = normalizeRole(existing?.role);
  let accountStatus = existing?.accountStatus ?? "active";
  let placementDay = existing?.placementDay ?? 1;

  if (!existing) {
    const [emailCollision] = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, authUser.email))
      .limit(1);
    if (emailCollision && !authUser.emailVerified) {
      return null;
    }

    let inserted:
      | {
          role: string;
          accountStatus: string;
          placementDay: number;
        }
      | undefined;

    try {
      const rows = await db
        .insert(schema.users)
        .values({
          id: authUser.id,
          email: authUser.email,
          name: displayName,
          emailVerified: Boolean(authUser.emailVerified),
          image: authUser.image ?? null,
          role: "learner",
          accountStatus: "active",
        })
        .onConflictDoNothing({ target: schema.users.id })
        .returning({
          role: schema.users.role,
          accountStatus: schema.users.accountStatus,
          placementDay: schema.users.placementDay,
        });
      inserted = rows[0];
    } catch {
      return null;
    }

    if (inserted) {
      effectiveRole = normalizeRole(inserted.role);
      accountStatus = inserted.accountStatus;
      placementDay = inserted.placementDay;

      const existingVisitor = await readExistingSignedVisitorId();
      const previewed = existingVisitor
        ? await hasVisitorPreviewed(existingVisitor.visitorHash)
        : null;
      await recordFunnelEvent({
        eventType: previewed === true ? "preview_signup_completed" : previewed === false ? "direct_signup_completed" : "unattributed_signup_completed",
        visitorHash: existingVisitor?.visitorHash ?? null,
        userId: authUser.id,
      });
    }
  } else {
    await db
      .update(schema.users)
      .set({
        name: displayName,
        emailVerified: Boolean(authUser.emailVerified),
        image: authUser.image ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, existing.id));
  }

  const targetUserId = existing?.id ?? authUser.id;
  if (accountStatus !== "active") {
    return {
      userId: targetUserId,
      email: authUser.email,
      name: displayName,
      role: effectiveRole,
      accountStatus,
      placementDay,
      hasActiveEntitlement: false,
      hasCompletedOnboarding: false,
    };
  }

  const [existingProfile] = await db
    .select({
      id: schema.userOnboardingProfiles.id,
      recommendedDay: schema.userOnboardingProfiles.recommendedDay,
    })
    .from(schema.userOnboardingProfiles)
    .where(eq(schema.userOnboardingProfiles.userId, targetUserId))
    .limit(1);

  let hasCompletedOnboarding = Boolean(existingProfile);

  // Seamless gradual-engagement bridge: claim guest onboarding survey upon login/signup
  if (!existingProfile) {
    try {
      const cookieStore = await cookies();
      const obToken = cookieStore.get("benkyo_ob_token")?.value;
      if (obToken) {
        const [claimed] = await db
          .update(schema.userOnboardingProfiles)
          .set({ userId: targetUserId, updatedAt: new Date() })
          .where(
            and(
              eq(schema.userOnboardingProfiles.anonymousToken, obToken),
              isNull(schema.userOnboardingProfiles.userId)
            )
          )
          .returning({ recommendedDay: schema.userOnboardingProfiles.recommendedDay });

        if (claimed) {
          hasCompletedOnboarding = true;
          placementDay = claimed.recommendedDay;
          await db
            .update(schema.users)
            .set({ placementDay: claimed.recommendedDay })
            .where(eq(schema.users.id, targetUserId));
          try {
            cookieStore.delete("benkyo_ob_token");
          } catch {
            // Cookie mutation is unsupported inside read-only Server Components; rotated on next POST.
          }
        }
      }
    } catch {
      // Cookie reads can be skipped safely outside request scopes.
    }
  }

  const now = new Date();
  const [entitlement] = await db
    .select({ id: schema.userEntitlements.id })
    .from(schema.userEntitlements)
    .where(
      and(
        eq(schema.userEntitlements.userId, targetUserId),
        eq(schema.userEntitlements.scope, "full_programme"),
        eq(schema.userEntitlements.status, "active"),
        or(isNull(schema.userEntitlements.expiresAt), gt(schema.userEntitlements.expiresAt, now))
      )
    )
    .limit(1);

  return {
    userId: targetUserId,
    email: authUser.email,
    name: displayName,
    role: effectiveRole,
    accountStatus,
    placementDay,
    hasActiveEntitlement: Boolean(entitlement),
    hasCompletedOnboarding,
  };
}
