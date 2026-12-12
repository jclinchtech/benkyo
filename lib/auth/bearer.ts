import crypto from "node:crypto";

const MIN_SECRET_LENGTH = 16;

/**
 * Constant-time Bearer token check used by private scheduled and internal worker routes.
 * Fails closed when the configured server secret is absent or too short.
 */
export function verifyBearerSecret(
  authorizationHeader: string | null,
  expectedSecret: string | undefined
): "missing_config" | "unauthorized" | "authorized" {
  if (!expectedSecret || expectedSecret.length < MIN_SECRET_LENGTH) {
    return "missing_config";
  }
  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    return "unauthorized";
  }

  const presented = authorizationHeader.slice("Bearer ".length).trim();
  const presentedBuf = Buffer.from(presented, "utf8");
  const expectedBuf = Buffer.from(expectedSecret, "utf8");

  if (presentedBuf.length !== expectedBuf.length) {
    return "unauthorized";
  }

  return crypto.timingSafeEqual(presentedBuf, expectedBuf) ? "authorized" : "unauthorized";
}
