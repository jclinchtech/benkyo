import { describe, expect, it } from "vitest";
import { ensureCryptoRandomUUID } from "@/lib/polyfills/crypto-random-uuid";

describe("lib/polyfills/crypto-random-uuid", () => {
  it("installs an RFC 4122 v4 randomUUID polyfill when randomUUID is absent on crypto", () => {
    const originalCrypto = globalThis.crypto;
    const mockCrypto = {
      getRandomValues: (arr: Uint8Array) => originalCrypto.getRandomValues(arr),
    };

    Object.defineProperty(globalThis, "crypto", {
      configurable: true,
      value: mockCrypto,
    });

    try {
      expect((globalThis.crypto as unknown as { randomUUID?: unknown }).randomUUID).toBeUndefined();
      ensureCryptoRandomUUID();
      const uuidFn = (globalThis.crypto as unknown as { randomUUID: () => string }).randomUUID;
      expect(typeof uuidFn).toBe("function");
      const generated = uuidFn();
      expect(generated).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      );
    } finally {
      Object.defineProperty(globalThis, "crypto", {
        configurable: true,
        value: originalCrypto,
      });
    }
  });
});
