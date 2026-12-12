import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";

interface ExpiredRecordingRow {
  id: string;
  r2_object_key: string;
}

interface ExpiredClosedAccountRow {
  id: string;
}

/**
 * Daily retention & lifecycle purge job:
 * 1. Delete expired learner voice objects (retention_expires_at < now()) from object storage
 *    and mark purged_at in speaking_attempts.
 * 2. Transition closed accounts whose retention_until elapsed (and no legal_hold_until)
 *    to anonymized status without deleting financial payment ledgers.
 */
export async function runRetentionPurgeJob(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const bucketName = process.env.AUDIO_S3_BUCKET ?? "uploads";
  const region = process.env.AWS_REGION ?? "us-east-1";

  if (!databaseUrl) {
    throw new Error("Missing DATABASE_URL for retention purge job");
  }

  const sql = neon(databaseUrl);
  const s3 =
    endpoint && accessKeyId && secretAccessKey
      ? new S3Client({
          region,
          endpoint,
          forcePathStyle: true,
          credentials: { accessKeyId, secretAccessKey },
        })
      : null;

  const expiredVoice = (await sql`
    SELECT id, r2_object_key
    FROM speaking_attempts
    WHERE purged_at IS NULL
      AND retention_expires_at < now()
    LIMIT 500
  `) as ExpiredRecordingRow[];

  let purgedVoices = 0;
  for (const row of expiredVoice) {
    if (row.r2_object_key && row.r2_object_key !== "text-fallback") {
      if (!s3) {
        throw new Error("Missing AWS S3 credentials: cannot purge expired voice object safely.");
      }
      try {
        await s3.send(
          new DeleteObjectCommand({
            Bucket: bucketName,
            Key: row.r2_object_key,
          })
        );
      } catch (err) {
        console.error(`Failed to delete object ${row.r2_object_key}:`, err);
        continue;
      }
    }

    await sql`
      UPDATE speaking_attempts
      SET purged_at = now()
      WHERE id = ${row.id}
    `;
    purgedVoices += 1;
  }

  const expiredAccounts = (await sql`
    SELECT id
    FROM users
    WHERE account_status = 'closed'
      AND retention_until IS NOT NULL
      AND retention_until < now()
      AND (legal_hold_until IS NULL OR legal_hold_until < now())
    LIMIT 100
  `) as ExpiredClosedAccountRow[];

  let anonymizedUsers = 0;
  for (const acc of expiredAccounts) {
    await sql`
      UPDATE users
      SET
        name = 'Anonymized Learner',
        email = ${`anon+${acc.id}@anonymized.benkyo.local`},
        image = NULL,
        account_status = 'anonymized',
        visibility_status = 'hidden',
        anonymized_at = now(),
        updated_at = now()
      WHERE id = ${acc.id}
    `;

    await sql`
      INSERT INTO account_lifecycle_events (
        user_id, previous_status, next_status, actor_id, reason
      ) VALUES (
        ${acc.id}, 'closed', 'anonymized', 'worker:retention-purge', 'Scheduled post-closure retention window expired'
      )
    `;
    anonymizedUsers += 1;
  }

  console.log(
    `Retention purge complete: ${purgedVoices} voice recording(s) purged, ${anonymizedUsers} account(s) anonymized.`
  );
}
