/**
 * Provide RFC 4122 v4 crypto.randomUUID() in non-HTTPS local LAN browser contexts
 * where window.crypto.getRandomValues exists but crypto.randomUUID is omitted.
 */
export function ensureCryptoRandomUUID(): void {
  if (typeof globalThis === "undefined") return;
  const cryptoObj = globalThis.crypto;
  if (
    !cryptoObj ||
    typeof cryptoObj.randomUUID === "function" ||
    typeof cryptoObj.getRandomValues !== "function"
  ) {
    return;
  }

  const randomUUIDFallback = (): `${string}-${string}-${string}-${string}-${string}` => {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
    return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}` as `${string}-${string}-${string}-${string}-${string}`;
  };

  try {
    Object.defineProperty(cryptoObj, "randomUUID", {
      configurable: true,
      writable: true,
      value: randomUUIDFallback,
    });
  } catch {
    // Ignore read-only environments where crypto properties cannot be defined.
  }
}

ensureCryptoRandomUUID();
