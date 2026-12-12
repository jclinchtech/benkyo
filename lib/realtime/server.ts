import { parseEnv } from "@neon/env";
import { createRealtime } from "@neon/realtime/server";
import { drizzleAdapter } from "@neon/realtime-drizzle";
import neonConfig from "@/neon";

function buildRealtime() {
  const { realtime } = parseEnv(neonConfig, ["NEON_REALTIME_SECRET"]);
  return createRealtime({
    secret: realtime.secret,
    db: "neondb",
    adapter: drizzleAdapter(),
  });
}

type RealtimeInstance = ReturnType<typeof buildRealtime>;

let cachedRealtime: RealtimeInstance | null = null;

/**
 * Lazily construct the Neon Realtime capability issuer for sealed live queries
 * (e.g. due FSRS review queues and lesson Q&A threads).
 */
export function getRealtime(): RealtimeInstance {
  if (!cachedRealtime) {
    cachedRealtime = buildRealtime();
  }
  return cachedRealtime;
}
