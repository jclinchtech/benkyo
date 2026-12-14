import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import {
  enforceGuestRateLimit,
  GUEST_VISITOR_COOKIE_NAME,
  resolveSignedVisitorId,
} from "@/lib/guest-allowance";
import { checkRateLimit } from "@/lib/rate-limit";
import { listUserSuggestions } from "@/lib/suggestions/queries";
import {
  createSuggestionSchema,
  sanitizePagePath,
  sanitizeSuggestionText,
} from "@/lib/suggestions/shared";

/** List only the authenticated learner's own submitted suggestions and latest review status. */
export async function GET(): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ items: [] });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  const items = await listUserSuggestions(session.userId);
  return NextResponse.json({ items });
}

/** Accept a rate-limited feature/content suggestion from a guest or active learner. */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = createSuggestionSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Please complete all required fields.";
    return NextResponse.json({ error: firstIssue }, { status: 400 });
  }

  let actorId: string;
  let visitorCookieToSet: string | null = null;

  if (session) {
    const userLimit = await checkRateLimit(`suggest:user:${session.userId}`, 10, 3600);
    if (!userLimit.allowed) {
      return NextResponse.json(
        { error: "You have reached the hourly suggestion limit. Please try again later." },
        { status: 429 }
      );
    }
    actorId = session.userId;
  } else {
    const visitor = await resolveSignedVisitorId();
    if (visitor.isNew) {
      visitorCookieToSet = visitor.signedCookieValue;
    }
    const guestLimit = await enforceGuestRateLimit({
      request,
      scope: "suggest",
      visitorHash: visitor.visitorHash,
      isNewVisitor: visitor.isNew,
      cookieLimit: 5,
      cookielessIpLimit: 3,
      ipCeilingLimit: 20,
      windowSeconds: 3600,
    });
    if (!guestLimit.allowed) {
      return NextResponse.json(
        { error: "Suggestion rate limit reached for this hour. Sign in or try again shortly." },
        { status: 429 }
      );
    }
    actorId = `guest:${visitor.visitorHash}`;
  }

  const suggestionId = `sug_${crypto.randomUUID()}`;
  const cleanTitle = sanitizeSuggestionText(parsed.data.title);
  const cleanDetails = sanitizeSuggestionText(parsed.data.details);
  const cleanPagePath = sanitizePagePath(parsed.data.pagePath);

  if (cleanTitle.length < 3 || cleanDetails.length < 10) {
    return NextResponse.json(
      { error: "Please include clear text in your title and suggestion." },
      { status: 400 }
    );
  }

  const db = getDb();
  const [inserted] = await db
    .insert(schema.auditLogs)
    .values({
      actorId,
      action: "platform.suggestion.submitted",
      targetType: "suggestion",
      targetId: suggestionId,
      metadata: {
        category: parsed.data.category,
        title: cleanTitle,
        details: cleanDetails,
        pagePath: cleanPagePath,
        submitterType: session ? "learner" : "guest",
        submitterLabel: session ? session.name : "Guest visitor",
        status: "new",
      },
    })
    .returning({ createdAt: schema.auditLogs.createdAt });

  const response = NextResponse.json(
    {
      ok: true,
      id: suggestionId,
      createdAt: (inserted?.createdAt ?? new Date()).toISOString(),
    },
    { status: 201 }
  );

  if (visitorCookieToSet) {
    response.cookies.set(GUEST_VISITOR_COOKIE_NAME, visitorCookieToSet, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }

  return response;
}
