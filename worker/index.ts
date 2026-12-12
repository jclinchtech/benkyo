import crypto from "node:crypto";
import http from "node:http";
import { z } from "zod";
import { runRetentionPurgeJob } from "./jobs/retention-purge.js";
import { runBatchTtsJob } from "./jobs/tts-batch.js";

const batchTtsPayloadSchema = z
  .object({
    startDay: z.number().int().min(1).max(60).default(1),
    endDay: z.number().int().min(1).max(60).default(6),
  })
  .refine((v) => v.startDay <= v.endDay, {
    message: "startDay must be less than or equal to endDay",
  });

function parseDaysArg(raw: string | undefined): [number, number] {
  if (!raw || !raw.startsWith("--days=")) return [1, 6];
  const value = raw.slice("--days=".length);
  const [s, e] = value.split("-");
  const startDay = Math.max(1, Number.parseInt(s ?? "1", 10) || 1);
  const endDay = Math.min(60, Number.parseInt(e ?? String(startDay), 10) || startDay);
  return [startDay, Math.max(startDay, endDay)];
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function verifyWorkerAuth(authHeader: string | undefined): "missing_config" | "unauthorized" | "authorized" {
  const expected = process.env.WORKER_AUTH_SECRET;
  if (!expected || expected.length < 16) return "missing_config";
  if (!authHeader || !authHeader.startsWith("Bearer ")) return "unauthorized";

  const presentedBuf = Buffer.from(authHeader.slice("Bearer ".length).trim(), "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (presentedBuf.length !== expectedBuf.length) return "unauthorized";

  return crypto.timingSafeEqual(presentedBuf, expectedBuf) ? "authorized" : "unauthorized";
}

async function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 64 * 1024) {
      throw new Error("Payload too large");
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? (JSON.parse(raw) as unknown) : {};
}

function startWorkerServer(): void {
  const port = Number.parseInt(process.env.PORT ?? "3000", 10) || 3000;
  let activeJob: string | null = null;

  const server = http.createServer(async (req, res) => {
    const method = req.method ?? "GET";
    const urlPath = (req.url ?? "/").split("?")[0] ?? "/";

    if (method === "GET" && urlPath === "/health") {
      sendJson(res, 200, { ok: true, service: "worker" });
      return;
    }

    if (method === "POST" && (urlPath === "/jobs/batch-tts" || urlPath === "/jobs/purge-retention")) {
      const auth = verifyWorkerAuth(req.headers.authorization);
      if (auth === "missing_config") {
        sendJson(res, 503, { ok: false, error: "WORKER_AUTH_SECRET is not configured" });
        return;
      }
      if (auth === "unauthorized") {
        sendJson(res, 401, { ok: false, error: "Unauthorized" });
        return;
      }
      if (activeJob) {
        sendJson(res, 409, { ok: false, error: `Worker busy running ${activeJob}` });
        return;
      }

      if (urlPath === "/jobs/purge-retention") {
        activeJob = "purge-retention";
        try {
          await runRetentionPurgeJob();
          sendJson(res, 200, { ok: true, job: "purge-retention" });
        } catch (err) {
          console.error("Worker purge-retention error:", err);
          sendJson(res, 500, { ok: false, error: "Retention purge job failed" });
        } finally {
          activeJob = null;
        }
        return;
      }

      let rawBody: unknown;
      try {
        rawBody = await readJsonBody(req);
      } catch {
        sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
        return;
      }

      const parsed = batchTtsPayloadSchema.safeParse(rawBody);
      if (!parsed.success) {
        sendJson(res, 400, { ok: false, error: "Invalid startDay/endDay payload" });
        return;
      }

      activeJob = "batch-tts";
      try {
        await runBatchTtsJob(parsed.data.startDay, parsed.data.endDay);
        sendJson(res, 200, {
          ok: true,
          job: "batch-tts",
          startDay: parsed.data.startDay,
          endDay: parsed.data.endDay,
        });
      } catch (err) {
        console.error("Worker batch-tts error:", err);
        sendJson(res, 500, { ok: false, error: "Batch TTS job failed" });
      } finally {
        activeJob = null;
      }
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found" });
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  server.listen(port, "0.0.0.0", () => {
    console.log(`BENKYO worker container listening on 0.0.0.0:${port}`);
  });
}

async function main() {
  const [, , command, arg1] = process.argv;

  if (!command || command === "serve") {
    startWorkerServer();
    return;
  }

  if (command === "batch-tts") {
    const [startDay, endDay] = parseDaysArg(arg1);
    await runBatchTtsJob(startDay, endDay);
    return;
  }

  if (command === "purge-retention") {
    await runRetentionPurgeJob();
    return;
  }

  console.error("Usage: tsx index.ts <serve | batch-tts --days=1-6 | purge-retention>");
  process.exit(1);
}

main().catch((err) => {
  console.error("Worker execution failed:", err);
  process.exit(1);
});
