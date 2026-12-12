import { eq, gte, lte, and } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getActiveUserSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";

const curriculumPatchSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("single"),
    dayNumber: z.number().int().min(1).max(60),
    publishStatus: z.enum(["draft", "published"]),
  }),
  z.object({
    mode: z.literal("bulk_all"),
    publishStatus: z.enum(["draft", "published"]),
  }),
]);

/**
 * Admin Curriculum QA endpoint to update lesson publish status across Days 1-60.
 */
export async function PATCH(request: Request): Promise<NextResponse> {
  const session = await getActiveUserSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.accountStatus !== "active" || !isAdminRole(session.role)) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const parsed = curriculumPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid curriculum QA payload" }, { status: 400 });
  }

  const db = getDb();

  if (parsed.data.mode === "single") {
    const { dayNumber, publishStatus } = parsed.data;
    await db.transaction(async (tx) => {
      await tx
        .update(schema.lessons)
        .set({ publishStatus })
        .where(eq(schema.lessons.dayNumber, dayNumber));

      await tx.insert(schema.auditLogs).values({
        actorId: session.userId,
        action: "admin.curriculum.status_updated",
        targetType: "lesson",
        targetId: `day-${dayNumber}`,
        metadata: { dayNumber, publishStatus },
      });
    });

    return NextResponse.json({ ok: true, mode: "single", dayNumber, publishStatus });
  }

  const { publishStatus } = parsed.data;
  await db.transaction(async (tx) => {
    await tx
      .update(schema.lessons)
      .set({ publishStatus })
      .where(and(gte(schema.lessons.dayNumber, 1), lte(schema.lessons.dayNumber, 60)));

    await tx.insert(schema.auditLogs).values({
      actorId: session.userId,
      action: "admin.curriculum.bulk_status_updated",
      targetType: "lessons",
      targetId: "days-1-60",
      metadata: { publishStatus },
    });
  });

  return NextResponse.json({ ok: true, mode: "bulk_all", publishStatus });
}
