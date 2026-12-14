import { NextResponse } from "next/server";
import { z } from "zod";
import { getActiveUserSession } from "@/lib/auth/session";
import { hasUserConvertedFromPreview, recordFunnelEvent } from "@/lib/funnel";
import {
  enforceGuestRateLimit,
  GUEST_VISITOR_COOKIE_NAME,
  readExistingSignedVisitorId,
  resolveSignedVisitorId,
} from "@/lib/guest-allowance";
import { checkRateLimit } from "@/lib/rate-limit";

const funnelBodySchema = z.object({
  eventType: z.enum([
    "guest_lesson_started",
    "post_preview_learning_started",
    "returning_signin",
  ]),
  dayNumber: z.number().int().min(1).max(365).optional(),
});

/**
 * Record bounded acquisition funnel milestones from browser transitions cleanly
 * while ensuring server-validated visitor identity and account state.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = funnelBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid funnel payload" }, { status: 400 });
  }

  const session = await getActiveUserSession();
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }

  if (parsed.data.eventType === "guest_lesson_started") {
    if (session) {
      return NextResponse.json({ ok: true, recorded: false });
    }
    const day = parsed.data.dayNumber ?? 1;
    if (day > 2) {
      return NextResponse.json({ error: "Guest preview is limited to Days 1-2" }, { status: 403 });
    }

    const visitor = await resolveSignedVisitorId();
    const rate = await enforceGuestRateLimit({
      request,
      scope: "funnel",
      visitorHash: visitor.visitorHash,
      isNewVisitor: visitor.isNew,
      cookieLimit: 60,
      cookielessIpLimit: 10,
      ipCeilingLimit: 120,
      windowSeconds: 3600,
    });
    if (!rate.allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const recorded = await recordFunnelEvent({
      eventType: "guest_lesson_started",
      visitorHash: visitor.visitorHash,
      dayNumber: day,
    });

    const response = NextResponse.json({ ok: true, recorded });
    if (visitor.isNew) {
      response.cookies.set(GUEST_VISITOR_COOKIE_NAME, visitor.signedCookieValue, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return response;
  }

  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rate = await checkRateLimit(`funnel:user:${session.userId}`, 60, 3600);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const visitor = await readExistingSignedVisitorId();

  if (parsed.data.eventType === "post_preview_learning_started") {
    const converted = await hasUserConvertedFromPreview(session.userId, visitor?.visitorHash);
    if (!converted) {
      return NextResponse.json({ ok: true, recorded: false });
    }
    const recorded = await recordFunnelEvent({
      eventType: "post_preview_learning_started",
      visitorHash: visitor?.visitorHash ?? null,
      userId: session.userId,
      dayNumber: parsed.data.dayNumber ?? 1,
    });
    return NextResponse.json({ ok: true, recorded });
  }

  const recorded = await recordFunnelEvent({
    eventType: "returning_signin",
    visitorHash: visitor?.visitorHash ?? null,
    userId: session.userId,
  });
  return NextResponse.json({ ok: true, recorded });
}
