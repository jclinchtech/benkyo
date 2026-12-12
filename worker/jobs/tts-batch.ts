import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { neon } from "@neondatabase/serverless";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  buildGeminiTtsRequestBody,
  buildJapaneseSsml,
  computeAssetContentHash,
  DEFAULT_JAPANESE_VOICES,
  GEMINI_TTS_VOICES,
} from "./ssml.js";

const execFileAsync = promisify(execFile);

interface TurnRow {
  turn_id: string;
  lesson_id: number;
  day_number: number;
  sequence_number: number;
  speaker: string;
  japanese_text: string;
}

async function normalizeToMp3(inputAudio: Buffer, inputExt: string, outFilePath: string): Promise<Buffer> {
  const tmpIn = `${outFilePath}.raw.${inputExt}`;
  await fs.writeFile(tmpIn, inputAudio);
  try {
    await execFileAsync("ffmpeg", [
      "-y",
      "-i",
      tmpIn,
      "-ac",
      "1",
      "-ar",
      "24000",
      "-af",
      "loudnorm=I=-16:TP=-1.5:LRA=11",
      outFilePath,
    ]);
    return await fs.readFile(outFilePath);
  } finally {
    await fs.rm(tmpIn, { force: true });
    await fs.rm(outFilePath, { force: true });
  }
}

async function synthesizeViaGeminiTts(params: {
  text: string;
  speaker: string;
  apiKey: string;
  model: string;
}): Promise<{ buffer: Buffer; ext: "wav"; voiceId: string } | null> {
  const voice = params.speaker === "B" ? GEMINI_TTS_VOICES.B : GEMINI_TTS_VOICES.A;
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": params.apiKey,
    },
    body: JSON.stringify(
      buildGeminiTtsRequestBody({
        text: params.text,
        voice,
        model: params.model,
      })
    ),
  });

  if (!response.ok) {
    console.error(`Gemini TTS HTTP ${response.status}`);
    return null;
  }

  const json = (await response.json()) as {
    steps?: Array<{
      content?: Array<{
        type?: string;
        mime_type?: string;
        data?: string;
      }>;
    }>;
  };

  const audioPart = json.steps?.[0]?.content?.find(
    (c) => c.type === "audio" && typeof c.data === "string" && c.data.length > 0
  );
  if (!audioPart?.data) return null;

  return {
    buffer: Buffer.from(audioPart.data, "base64"),
    ext: "wav",
    voiceId: voice,
  };
}

async function synthesizeViaAzureTts(params: {
  text: string;
  speaker: string;
  speechKey: string;
  speechRegion: string;
}): Promise<{ buffer: Buffer; ext: "mp3"; voiceId: string } | null> {
  const voiceId = params.speaker === "B" ? DEFAULT_JAPANESE_VOICES.B : DEFAULT_JAPANESE_VOICES.A;
  const ssml = buildJapaneseSsml({ text: params.text, voiceId });
  const ttsRes = await fetch(
    `https://${encodeURIComponent(params.speechRegion)}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": params.speechKey,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "benkyo-shimatsu-worker",
      },
      body: ssml,
    }
  );

  if (!ttsRes.ok) {
    console.error(`Azure TTS failed: HTTP ${ttsRes.status}`);
    return null;
  }

  return {
    buffer: Buffer.from(await ttsRes.arrayBuffer()),
    ext: "mp3",
    voiceId,
  };
}

/**
 * Batch-generate normalized ja-JP audio clips using Gemini TTS (primary) or optional
 * Azure Speech SSML fallback, and upload immutable objects + audio_assets rows to Neon.
 */
export async function runBatchTtsJob(startDay: number, endDay: number): Promise<void> {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile("../.env.local");
    } catch {
      // Ignore when injected externally
    }
  }

  const databaseUrl = process.env.DATABASE_URL;
  const geminiKey = process.env.GEMINI_API_KEY;
  const geminiTtsModel = process.env.GEMINI_TTS_MODEL ?? "gemini-3.8-flash-tts";
  const speechKey = process.env.AZURE_SPEECH_KEY;
  const speechRegion = process.env.AZURE_SPEECH_REGION;
  const bucketName = process.env.AUDIO_S3_BUCKET ?? "uploads";
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION ?? "us-east-1";

  const hasGemini = Boolean(geminiKey && !geminiKey.startsWith("replace-with-"));
  const hasAzure = Boolean(speechKey && !speechKey.startsWith("replace-with-") && speechRegion);

  if (!databaseUrl || (!hasGemini && !hasAzure) || !endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing required env: DATABASE_URL, AWS_* S3 credentials, and either GEMINI_API_KEY or AZURE_SPEECH_KEY."
    );
  }

  const sql = neon(databaseUrl);
  const s3 = new S3Client({
    region,
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });

  const rows = (await sql`
    SELECT
      dt.id AS turn_id,
      l.id AS lesson_id,
      l.day_number,
      dt.sequence_number,
      dt.speaker,
      dt.japanese_text
    FROM dialogue_turns dt
    JOIN lessons l ON l.id = dt.lesson_id
    WHERE l.day_number >= ${startDay} AND l.day_number <= ${endDay}
    ORDER BY l.day_number ASC, dt.sequence_number ASC
  `) as TurnRow[];

  console.log(
    `Processing ${rows.length} dialogue turns across Days ${startDay}-${endDay} using ${hasGemini ? "Gemini TTS" : "Azure TTS"}...`
  );

  let generated = 0;
  for (const row of rows) {
    const targetVoice = hasGemini
      ? row.speaker === "B"
        ? GEMINI_TTS_VOICES.B
        : GEMINI_TTS_VOICES.A
      : row.speaker === "B"
        ? DEFAULT_JAPANESE_VOICES.B
        : DEFAULT_JAPANESE_VOICES.A;

    const contentHash = computeAssetContentHash(row.japanese_text, targetVoice);
    const assetId = `aud_${row.turn_id}_${contentHash.slice(0, 8)}`;

    const existing = (await sql`
      SELECT id FROM audio_assets
      WHERE lesson_id = ${row.lesson_id}
        AND item_key = ${row.turn_id}
        AND content_hash = ${contentHash}
      LIMIT 1
    `) as Array<{ id: string }>;

    if (existing.length > 0) {
      continue;
    }

    const synthesized = hasGemini
      ? await synthesizeViaGeminiTts({
          text: row.japanese_text,
          speaker: row.speaker,
          apiKey: geminiKey!,
          model: geminiTtsModel,
        })
      : await synthesizeViaAzureTts({
          text: row.japanese_text,
          speaker: row.speaker,
          speechKey: speechKey!,
          speechRegion: speechRegion!,
        });

    if (!synthesized) {
      console.error(`TTS skipped for ${row.turn_id}`);
      continue;
    }

    const normalizedPath = path.join(os.tmpdir(), `${assetId}.mp3`);
    const finalAudio = await normalizeToMp3(synthesized.buffer, synthesized.ext, normalizedPath);
    const objectKey = `lessons/day-${String(row.day_number).padStart(2, "0")}/${row.turn_id}-${contentHash.slice(0, 12)}.mp3`;

    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: objectKey,
        Body: finalAudio,
        ContentType: "audio/mpeg",
        CacheControl: "public, max-age=31536000, immutable",
      })
    );

    await sql`
      INSERT INTO audio_assets (
        id, lesson_id, asset_type, item_key, language_code, voice_provider,
        voice_id, r2_key, duration_ms, content_hash, content_version, qa_status
      ) VALUES (
        ${assetId}, ${row.lesson_id}, 'dialogue_turn', ${row.turn_id}, 'ja-JP',
        ${hasGemini ? "gemini_tts" : "azure_speech"},
        ${synthesized.voiceId}, ${objectKey}, 0, ${contentHash}, 1, 'ready'
      )
      ON CONFLICT (id) DO NOTHING
    `;
    generated += 1;
  }

  console.log(`Batch TTS complete. Generated/uploaded ${generated} clip(s).`);
}
