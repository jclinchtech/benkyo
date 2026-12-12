import { ensureCryptoRandomUUID } from "@/lib/polyfills/crypto-random-uuid";

type BetterAuthNextClient = ReturnType<
  typeof import("@neon/auth/next")["createAuthClient"]
>;

let cachedAuthClient: BetterAuthNextClient | null = null;

/**
 * Lazily import and construct the browser auth client AFTER ensuring crypto.randomUUID()
 * exists (prevents crashes on plain-HTTP mobile LAN origins).
 */
export async function getAuthClient(): Promise<BetterAuthNextClient> {
  ensureCryptoRandomUUID();
  if (cachedAuthClient) return cachedAuthClient;

  const { createAuthClient } = await import("@neon/auth/next");
  cachedAuthClient = createAuthClient();
  return cachedAuthClient;
}
