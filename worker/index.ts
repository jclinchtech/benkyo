import { runRetentionPurgeJob } from "./jobs/retention-purge.js";
import { runBatchTtsJob } from "./jobs/tts-batch.js";

function parseDaysArg(raw: string | undefined): [number, number] {
  if (!raw || !raw.startsWith("--days=")) return [1, 6];
  const value = raw.slice("--days=".length);
  const [s, e] = value.split("-");
  const startDay = Math.max(1, Number.parseInt(s ?? "1", 10) || 1);
  const endDay = Math.min(60, Number.parseInt(e ?? String(startDay), 10) || startDay);
  return [startDay, Math.max(startDay, endDay)];
}

async function main() {
  const [, , command, arg1] = process.argv;

  if (command === "batch-tts") {
    const [startDay, endDay] = parseDaysArg(arg1);
    await runBatchTtsJob(startDay, endDay);
    return;
  }

  if (command === "purge-retention") {
    await runRetentionPurgeJob();
    return;
  }

  console.error("Usage: tsx index.ts <batch-tts --days=1-6 | purge-retention>");
  process.exit(1);
}

main().catch((err) => {
  console.error("Worker execution failed:", err);
  process.exit(1);
});
