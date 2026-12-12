import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { and, eq, isNotNull, isNull, lt, or } from "drizzle-orm";
import { getDb, schema } from "@/db";

export interface RetentionPurgeSummary {
  purgedVoices: number;
  anonymizedUsers: number;
}

/**
 * Daily retention and Account Lifecycle cleanup executed by the Vercel Schedule:
 * 1. Delete expired learner voice objects from S3/Neon Object Storage and stamp purged_at.
 * 2. Transition closed accounts whose retention window elapsed (and no active legal hold)
 *    to anonymized status without deleting payment ledgers or audit trails.
 */
export async function runScheduledRetentionPurge(): Promise<RetentionPurgeSummary> {
  const db = getDb();
  const now = new Date();

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const bucketName = process.env.AUDIO_S3_BUCKET ?? "uploads";
  const region = process.env.AWS_REGION ?? "us-east-1";

  const s3 =
    endpoint && accessKeyId && secretAccessKey
      ? new S3Client({
          region,
          endpoint,
          forcePathStyle: true,
          credentials: { accessKeyId, secretAccessKey },
        })
      : null;

  const expiredVoice = await db
    .select({
      id: schema.speakingAttempts.id,
      r2ObjectKey: schema.speakingAttempts.r2ObjectKey,
    })
    .from(schema.speakingAttempts)
    .where(
      and(
        isNull(schema.speakingAttempts.purgedAt),
        lt(schema.speakingAttempts.retentionExpiresAt, now)
      )
    )
    .limit(500);

  let purgedVoices = 0;
  for (const row of expiredVoice) {
    if (row.r2ObjectKey && row.r2ObjectKey !== "text-fallback") {
      if (!s3) {
        throw new Error("Missing object storage credentials: cannot purge voice object safely.");
      }
      await s3.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: row.r2ObjectKey,
        })
      );
    }

    await db
      .update(schema.speakingAttempts)
      .set({ purgedAt: now })
      .where(eq(schema.speakingAttempts.id, row.id));
    purgedVoices += 1;
  }

  const expiredAccounts = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(
      and(
        eq(schema.users.accountStatus, "closed"),
        isNotNull(schema.users.retentionUntil),
        lt(schema.users.retentionUntil, now),
        or(isNull(schema.users.legalHoldUntil), lt(schema.users.legalHoldUntil, now))
      )
    )
    .limit(100);

  let anonymizedUsers = 0;
  for (const acc of expiredAccounts) {
    await db.transaction(async (tx) => {
      await tx
        .update(schema.users)
        .set({
          name: "Anonymized Learner",
          email: `anon+${acc.id}@anonymized.benkyo.local`,
          image: null,
          accountStatus: "anonymized",
          visibilityStatus: "hidden",
          anonymizedAt: now,
          updatedAt: now,
        })
        .where(and(eq(schema.users.id, acc.id), eq(schema.users.accountStatus, "closed")));

      await tx.insert(schema.accountLifecycleEvents).values({
        userId: acc.id,
        previousStatus: "closed",
        nextStatus: "anonymized",
        actorId: "vercel:retention-purge",
        reason: "Scheduled post-closure retention window expired",
      });

      await tx.insert(schema.auditLogs).values({
        actorId: "vercel:retention-purge",
        action: "account.retention.anonymized",
        targetType: "user",
        targetId: acc.id,
        metadata: { reason: "retention_until_elapsed", timestamp: now.toISOString() },
      });
    });
    anonymizedUsers += 1;
  }

  return { purgedVoices, anonymizedUsers };
}
