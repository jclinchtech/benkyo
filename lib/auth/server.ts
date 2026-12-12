import { parseEnv } from "@neon/env";
import { createNeonAuth } from "@neon/auth/next/server";
import { requireEnvKey } from "@/lib/env";
import neonConfig from "@/neon";

type NeonAuthInstance = ReturnType<typeof createNeonAuth>;

let cachedAuth: NeonAuthInstance | null = null;

/**
 * Lazily construct the Neon Managed Better Auth server helper using
 * NEON_AUTH_BASE_URL (validated via @neon/env) and NEON_AUTH_COOKIE_SECRET.
 */
export function getNeonAuth(): NeonAuthInstance {
  if (cachedAuth) return cachedAuth;
  const { auth } = parseEnv(neonConfig, ["NEON_AUTH_BASE_URL"]);
  const cookieSecret = requireEnvKey("NEON_AUTH_COOKIE_SECRET");

  cachedAuth = createNeonAuth({
    baseUrl: auth.baseUrl,
    cookies: {
      secret: cookieSecret,
    },
  });

  return cachedAuth;
}
