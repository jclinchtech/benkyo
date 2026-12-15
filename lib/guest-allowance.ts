import crypto from "node:crypto";
import { cookies } from "next/headers";
import { checkRateLimit } from "@/lib/rate-limit";

export const GUEST_AI_ALLOWANCE_LIMIT = 3;
export const GUEST_VOICE_ALLOWANCE_LIMIT = 3;
export const GUEST_VISITOR_COOKIE_NAME = "benkyo_visitor_id";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SIG_HEX_REGEX = /^[0-9a-f]{32}$/i;

let ephemeralDevSecret: string | null = null;

function getSigningSecret(): string {
  const configured = process.env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEON_AUTH_COOKIE_SECRET must be set to at least 32 characters in production.");
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

export function signVisitorId(visitorId: string): string {
  return crypto
    .createHmac("sha256", getSigningSecret())
    .update(visitorId, "utf8")
    .digest("hex")
    .slice(0, 32);
}

/** Hash visitor identity one-way before DB rate limiting or funnel analytics storage. */
export function hashVisitorId(visitorId: string): string {
  return crypto.createHash("sha256").update(visitorId, "utf8").digest("hex").slice(0, 32);
}

/** Hash network client IP from platform headers for cookieless anti-bypass rate limiting. */
export function hashClientNetworkIdentity(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  const ip = forwarded || realIp || cfIp || "unknown-network";
  return crypto.createHash("sha256").update(`ip:${ip}`, "utf8").digest("hex").slice(0, 32);
}

/** Validate a signed visitor cookie string (`<uuid>.<hmac>`) in constant time. */
export function verifySignedVisitorCookieValue(
  raw: string | undefined
): { visitorId: string; visitorHash: string; signedCookieValue: string } | null {
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;

  const [id, sig] = parts;
  if (!id || !sig || !UUID_REGEX.test(id) || !SIG_HEX_REGEX.test(sig)) {
    return null;
  }

  const expected = signVisitorId(id);
  const a = Buffer.from(sig.toLowerCase(), "utf8");
  const b = Buffer.from(expected.toLowerCase(), "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  return {
    visitorId: id,
    visitorHash: hashVisitorId(id),
    signedCookieValue: raw,
  };
}

/** Read an existing verified visitor cookie without generating a new one. */
export async function readExistingSignedVisitorId(): Promise<{
  visitorId: string;
  visitorHash: string;
  signedCookieValue: string;
} | null> {
  try {
    const cookieStore = await cookies();
    return verifySignedVisitorCookieValue(cookieStore.get(GUEST_VISITOR_COOKIE_NAME)?.value);
  } catch {
    return null;
  }
}

/**
 * Resolve or issue a signed HttpOnly anonymous visitor ID cookie so guest AI/Voice
 * allowances are keyed cleanly on a tamper-resistant server token rather than spoofed headers.
 */
export async function resolveSignedVisitorId(): Promise<{
  visitorId: string;
  visitorHash: string;
  signedCookieValue: string;
  isNew: boolean;
}> {
  const existing = await readExistingSignedVisitorId();
  if (existing) {
    return {
      ...existing,
      isNew: false,
    };
  }

  const freshId = crypto.randomUUID();
  const signedCookieValue = `${freshId}.${signVisitorId(freshId)}`;
  return {
    visitorId: freshId,
    visitorHash: hashVisitorId(freshId),
    signedCookieValue,
    isNew: true,
  };
}

/**
 * Dual-keyed guest quota combining HMAC-signed visitor cookie limits with
 * network-IP / cookieless anti-bypass ceilings so dropping cookies cannot reset allowances.
 */
export async function enforceGuestRateLimit(params: {
  request: Request;
  scope: "voice" | "rp" | "funnel" | "tts" | "suggest" | "explain";
  visitorHash: string;
  isNewVisitor: boolean;
  cookieLimit: number;
  cookielessIpLimit: number;
  ipCeilingLimit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number }> {
  const ipHash = hashClientNetworkIdentity(params.request);
  const [cookieRate, ipRate] = await Promise.all([
    checkRateLimit(
      `${params.scope}:guest:${params.visitorHash}`,
      params.cookieLimit,
      params.windowSeconds
    ),
    checkRateLimit(
      `${params.scope}:ip:${ipHash}`,
      params.ipCeilingLimit,
      params.windowSeconds
    ),
  ]);

  if (!cookieRate.allowed || !ipRate.allowed) {
    return { allowed: false, remaining: 0 };
  }

  if (params.isNewVisitor) {
    const cookielessRate = await checkRateLimit(
      `${params.scope}:cookieless:${ipHash}`,
      params.cookielessIpLimit,
      params.windowSeconds
    );
    if (!cookielessRate.allowed) {
      return { allowed: false, remaining: 0 };
    }
  }

  return {
    allowed: true,
    remaining: Math.min(cookieRate.remaining, ipRate.remaining),
  };
}
