import { parseEnv } from "@neon/env";
import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import neonConfig from "@/neon";
import * as schema from "./schema";

let cachedPool: Pool | null = null;
let cachedDb: NeonDatabase<typeof schema> | null = null;

/**
 * Lazily construct the Neon serverless Pool Drizzle client using the pooled DATABASE_URL
 * declared via neon.ts and validated by @neon/env, enabling interactive SQL transactions.
 */
export function getDb(): NeonDatabase<typeof schema> {
  if (cachedDb) return cachedDb;
  const { postgres } = parseEnv(neonConfig, ["DATABASE_URL"]);
  cachedPool = new Pool({ connectionString: postgres.databaseUrl });
  cachedDb = drizzle({ client: cachedPool, schema });
  return cachedDb;
}

/** Close any cached WebSocket pool cleanly in standalone CLI scripts. */
export async function closeDb(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedDb = null;
  }
}

export { schema };
