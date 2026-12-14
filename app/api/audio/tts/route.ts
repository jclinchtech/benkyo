import { NextResponse } from "next/server";
import { z } from "zod";
import { getBillingPolicy } from "@/db/queries";
import {
  getCachedJapaneseAudio,
  synthesizeJapaneseAudioWithStatus,
} from "@/lib/audio/tts";
import { getActiveUserSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import {
  enforceGuestRateLimit,
  GUEST_VISITOR_COOKIE_NAME,
  resolveSignedVisitorId,
} from "@/lib/guest-allowance";
import { canAccessLearningDay } from "@/lib/learning-access";
import {
  buildQuotaPausedPayload,
  getQuotaStatus,
  recordQuotaUsage,
  triggerProviderQuotaExhaustion,
} from "@/lib/quota/monitor";
import { checkRateLimit } from "@/lib/rate-limit";

const ttsQuerySchema = z.object({
  text: z.string().trim().min(1).max(160),
  speaker: z.enum(["A", "B"]).default("A"),
  day: z.coerce.number().int().min(1).max(365).optional(),
});

/**
 * Serve live synthesized Japanese `audio/wav` via Gemini TTS (`gemini-3.8-flash-tts`)
 * with LRU phrase caching so audio plays reliably on mobile and desktop browsers
 * without requiring system Japanese speechSynthesis voice packs.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const parsed = ttsQuerySchema.safeParse({
    text: url.searchParams.get("text") ?? "",
    speaker: url.searchParams.get("speaker") ?? "A",
    day: url.searchParams.get("day") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid TTS audio request" }, { status: 400 });
  }

  const [session, policy] = await Promise.all([getActiveUserSession(), getBillingPolicy()]);
  if (session && session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account is inactive" }, { status: 403 });
  }

  const dayToCheck = parsed.data.day ?? 1;
  if (
    !canAccessLearningDay(
      dayToCheck,
      Boolean(session),
      Boolean(session?.hasActiveEntitlement),
      policy.paywallEnabled
    )
  ) {
    return NextResponse.json(
      { error: session ? "Upgrade required for this day audio" : "Sign in beyond Day 2 preview" },
      { status: session ? 403 : 401 }
    );
  }

  const env = getEnv();
  const hasUsableGemini =
    Boolean(env.GEMINI_API_KEY) &&
    !env.GEMINI_API_KEY!.startsWith("replace-with-") &&
    env.GEMINI_API_KEY!.length > 12;

  if (!hasUsableGemini) {
    return NextResponse.json({ error: "TTS service unconfigured" }, { status: 503 });
  }

  const cachedAudio = getCachedJapaneseAudio({
    text: parsed.data.text,
    speaker: parsed.data.speaker,
    model: env.GEMINI_TTS_MODEL,
  });

  let visitorCookieToSet: string | null = null;
  let wavBuffer = cachedAudio;

  if (!wavBuffer) {
    const voiceQuota = await getQuotaStatus("voice", env);
    if (voiceQuota.paused) {
      return NextResponse.json(
        buildQuotaPausedPayload("voice", voiceQuota.pausedUntil),
        { status: 503 }
      );
    }

    if (session) {
      const rate = await checkRateLimit(`tts:user:${session.userId}`, 180, 3600);
      if (!rate.allowed) {
        return NextResponse.json({ error: "Audio synthesis rate limit reached" }, { status: 429 });
      }
    } else {
      const visitor = await resolveSignedVisitorId();
      if (visitor.isNew) {
        visitorCookieToSet = visitor.signedCookieValue;
      }
      const guestRate = await enforceGuestRateLimit({
        request,
        scope: "tts",
        visitorHash: visitor.visitorHash,
        isNewVisitor: visitor.isNew,
        cookieLimit: 80,
        cookielessIpLimit: 40,
        ipCeilingLimit: 180,
        windowSeconds: 3600,
      });
      if (!guestRate.allowed) {
        return NextResponse.json(
          { error: "Guest audio synthesis rate limit reached" },
          { status: 429 }
        );
      }
    }

    await recordQuotaUsage("voice", env);
    const ttsResult = await synthesizeJapaneseAudioWithStatus({
      text: parsed.data.text,
      speaker: parsed.data.speaker,
      apiKey: env.GEMINI_API_KEY!,
      model: env.GEMINI_TTS_MODEL,
    });

    if (ttsResult.quotaExhausted) {
      const paused = await triggerProviderQuotaExhaustion(
        "voice",
        "Gemini TTS API quota exhausted (HTTP 429)",
        env
      );
      return NextResponse.json(buildQuotaPausedPayload("voice", paused.pausedUntil), {
        status: 503,
      });
    }

    wavBuffer = ttsResult.buffer;
  }

  if (!wavBuffer) {
    return NextResponse.json({ error: "Unable to synthesize audio right now" }, { status: 503 });
  }

  const cacheControl = visitorCookieToSet
    ? "private, no-store"
    : parsed.data.day && parsed.data.day >= 3
      ? "private, max-age=86400"
      : "public, max-age=86400";

  const response = new NextResponse(new Uint8Array(wavBuffer), {
    status: 200,
    headers: {
      "Content-Type": "audio/wav",
      "Content-Length": String(wavBuffer.length),
      "Cache-Control": cacheControl,
    },
  });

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
