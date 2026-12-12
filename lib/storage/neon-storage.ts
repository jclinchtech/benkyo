import { parseEnv } from "@neon/env";
import { Files, type SignedUpload } from "files-sdk";
import { neon } from "files-sdk/neon";
import neonConfig from "@/neon";

let cachedUploadsBucket: Files | null = null;

/**
 * Return a branch-aware Files SDK client bound to the private "uploads" Neon
 * Object Storage bucket declared in neon.ts.
 */
export function getUploadsBucket(): Files {
  if (cachedUploadsBucket) return cachedUploadsBucket;

  // Validate branch-scoped AWS_* object storage credentials injected by Neon.
  parseEnv(neonConfig, [
    "AWS_ACCESS_KEY_ID",
    "AWS_SECRET_ACCESS_KEY",
    "AWS_ENDPOINT_URL_S3",
    "AWS_REGION",
  ]);

  cachedUploadsBucket = new Files({
    adapter: neon({ bucket: "uploads" }),
  });

  return cachedUploadsBucket;
}

/** Issue a short-lived signed PUT URL scoped to a learner's private voice recording path. */
export async function createLearnerRecordingUploadUrl(
  userId: string,
  attemptId: string
): Promise<SignedUpload> {
  const bucket = getUploadsBucket();
  const key = `recordings/${userId}/${attemptId}.webm`;
  return bucket.signedUploadUrl(key, {
    expiresIn: 120,
    contentType: "audio/webm",
    maxSize: 5 * 1024 * 1024,
  });
}

/** Issue a short-lived signed GET URL for a private learner voice recording. */
export async function createLearnerRecordingReadUrl(key: string): Promise<string> {
  const bucket = getUploadsBucket();
  return bucket.url(key, { expiresIn: 300 });
}
