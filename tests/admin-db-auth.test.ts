import { describe, expect, it } from "vitest";
import {
  hashScryptPassword,
  signAdminSessionToken,
  verifyAdminSessionToken,
  verifyScryptPassword,
} from "../admin/lib/auth/db-auth";

describe("admin database authentication and signed session tokens", () => {
  it("verifies Better Auth scrypt password hashes and rejects invalid passwords", async () => {
    const hash = await hashScryptPassword("CorrectHorseBatteryStaple!");
    expect(hash.split(":")).toHaveLength(2);
    expect(await verifyScryptPassword(hash, "CorrectHorseBatteryStaple!")).toBe(true);
    expect(await verifyScryptPassword(hash, "WrongPassword")).toBe(false);
    expect(await verifyScryptPassword(null, "Anything")).toBe(false);
  }, 30_000);

  it("signs and verifies HMAC admin session tokens while rejecting tampered or expired tokens", () => {
    const secret = "test-secret-key-at-least-32-characters-long";
    const now = 1_750_000_000;
    const token = signAdminSessionToken("user-123", secret, now);

    const verified = verifyAdminSessionToken(token, secret, now + 60);
    expect(verified?.uid).toBe("user-123");

    expect(verifyAdminSessionToken(token, secret, now + 60 * 60 * 13)).toBeNull();
    expect(verifyAdminSessionToken(`${token}tamper`, secret, now + 60)).toBeNull();
    expect(verifyAdminSessionToken(token, "wrong-secret-key-at-least-32-chars", now + 60)).toBeNull();
    expect(verified?.jti).toMatch(/^[0-9a-f-]{36}$/i);
  });
});
