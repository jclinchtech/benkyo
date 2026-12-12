import { NextResponse } from "next/server";
import { verifyBearerSecret } from "@/lib/auth/bearer";
import { runScheduledRetentionPurge } from "@/lib/jobs/retention-purge";

async function handleScheduleRequest(request: Request): Promise<NextResponse> {
  const status = verifyBearerSecret(
    request.headers.get("authorization"),
    process.env.CRON_SECRET
  );

  if (status === "missing_config") {
    return NextResponse.json(
      { ok: false, error: "Scheduled job secret not configured" },
      { status: 503 }
    );
  }
  if (status === "unauthorized") {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const summary = await runScheduledRetentionPurge();
  return NextResponse.json({ ok: true, ...summary }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse> {
  return handleScheduleRequest(request);
}

export async function GET(request: Request): Promise<NextResponse> {
  return handleScheduleRequest(request);
}
