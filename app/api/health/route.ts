import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { getEnv } from "@/lib/env";

/** Report database readiness without disclosing infrastructure configuration. */
export async function GET(): Promise<NextResponse> {
  try {
    if (!getEnv().DATABASE_URL) throw new Error("Database unavailable");
    await getDb().execute(sql`SELECT 1`);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { ok: false },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
