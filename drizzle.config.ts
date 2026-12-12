import { defineConfig } from "drizzle-kit";

// Load .env.local for local Drizzle CLI runs when env vars are not already injected.
if (!process.env.DATABASE_URL_UNPOOLED && !process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // Ignore when .env.local is absent (e.g. CI with injected env).
  }
}

export default defineConfig({
  schema: "./db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // Always use the direct (non-pooled) Neon connection string for migrations.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
});
