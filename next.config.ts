import os from "node:os";
import type { NextConfig } from "next";

/** Automatically allow all local and LAN IPv4 addresses reported by this machine during dev. */
function getLocalNetworkOrigins(): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1"]);
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal && entry.address) {
        origins.add(entry.address);
      }
    }
  }
  return Array.from(origins);
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true },
  allowedDevOrigins: getLocalNetworkOrigins(),
};

export default nextConfig;
