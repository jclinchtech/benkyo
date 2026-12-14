import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { SuggestionCategory, SuggestionStatus } from "@/lib/suggestions/shared";

export interface UserSuggestionView {
  id: string;
  category: SuggestionCategory;
  title: string;
  details: string;
  pagePath: string;
  status: SuggestionStatus;
  adminNote: string | null;
  createdAt: string;
}

interface SubmittedMetadata {
  category?: SuggestionCategory;
  title?: string;
  details?: string;
  pagePath?: string;
}

interface UpdatedMetadata {
  status?: SuggestionStatus;
  adminNote?: string;
}

/** Query a single authenticated learner's own submitted suggestions and latest review statuses. */
export async function listUserSuggestions(userId: string): Promise<UserSuggestionView[]> {
  if (!process.env.DATABASE_URL) return [];

  const db = getDb();
  const submitted = await db
    .select({
      targetId: schema.auditLogs.targetId,
      metadata: schema.auditLogs.metadata,
      createdAt: schema.auditLogs.createdAt,
    })
    .from(schema.auditLogs)
    .where(
      and(
        eq(schema.auditLogs.actorId, userId),
        eq(schema.auditLogs.targetType, "suggestion"),
        eq(schema.auditLogs.action, "platform.suggestion.submitted")
      )
    )
    .orderBy(desc(schema.auditLogs.createdAt))
    .limit(20);

  if (submitted.length === 0) return [];

  const targetIds = submitted.map((row) => row.targetId);
  const updates = await db
    .select({
      targetId: schema.auditLogs.targetId,
      metadata: schema.auditLogs.metadata,
    })
    .from(schema.auditLogs)
    .where(
      and(
        eq(schema.auditLogs.targetType, "suggestion"),
        eq(schema.auditLogs.action, "platform.suggestion.updated"),
        inArray(schema.auditLogs.targetId, targetIds)
      )
    )
    .orderBy(desc(schema.auditLogs.createdAt));

  const latestByTarget = new Map<string, UpdatedMetadata>();
  for (const row of updates) {
    if (!latestByTarget.has(row.targetId)) {
      latestByTarget.set(row.targetId, (row.metadata ?? {}) as UpdatedMetadata);
    }
  }

  return submitted.map((row) => {
    const meta = (row.metadata ?? {}) as SubmittedMetadata;
    const latest = latestByTarget.get(row.targetId);
    return {
      id: row.targetId,
      category: meta.category ?? "other",
      title: meta.title ?? "",
      details: meta.details ?? "",
      pagePath: meta.pagePath ?? "/",
      status: latest?.status ?? "new",
      adminNote: latest?.adminNote ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  });
}
