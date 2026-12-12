import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getBillingPolicy } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { canAccessCurriculumDay } from "@/lib/payments/verify";
import { getUploadsBucket } from "@/lib/storage/neon-storage";
import { extensionForVoiceMime, voiceUploadRequestSchema } from "@/lib/voice/assess";

/**
 * Issue a short-lived (120s) signed PUT URL scoped strictly to the authenticated learner's prefix,
 * enforcing MIME, size (<= 5 MB), duration (<= 30s), and day access boundaries.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required for voice recording upload" }, { status: 401 });
  }
  if (session.accountStatus !== "active") {
    return NextResponse.json({ error: "Account inactive" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = voiceUploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Unsupported audio format, size (> 5 MB), or duration (> 30s)." },
      { status: 400 }
    );
  }

  const policy = await getBillingPolicy();
  if (
    !canAccessCurriculumDay(
      parsed.data.dayNumber,
      session.hasActiveEntitlement,
      policy.paywallEnabled
    )
  ) {
    return NextResponse.json({ error: "Upgrade required for this day" }, { status: 403 });
  }

  const env = getEnv();
  if (
    !env.AWS_ACCESS_KEY_ID ||
    !env.AWS_SECRET_ACCESS_KEY ||
    !env.AWS_ENDPOINT_URL_S3 ||
    !env.AWS_REGION
  ) {
    return NextResponse.json(
      { error: "Object storage credentials are not configured" },
      { status: 503 }
    );
  }

  const attemptId = `spk_${crypto.randomUUID()}`;
  const ext = extensionForVoiceMime(parsed.data.contentType);
  const objectKey = `recordings/${session.userId}/${attemptId}.${ext}`;
  const bucket = getUploadsBucket();

  const signed = await bucket.signedUploadUrl(objectKey, {
    expiresIn: 120,
    contentType: parsed.data.contentType,
    maxSize: 5 * 1024 * 1024,
  });

  return NextResponse.json({
    attemptId,
    objectKey,
    uploadUrl: signed.url,
    expiresInSeconds: 120,
  });
}
