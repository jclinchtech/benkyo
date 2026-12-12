import { eq, sql } from "drizzle-orm";
import { closeDb, getDb, schema } from "@/db";

try {
  process.loadEnvFile(".env.local");
} catch {
  // Ignore when env vars are already loaded.
}

async function promoteAdmin() {
  const targetEmail = process.argv[2]?.trim().toLowerCase();
  if (!targetEmail || !targetEmail.includes("@")) {
    console.error("Usage: yarn admin:promote <user-email>");
    process.exit(1);
  }

  const db = getDb();

  // Check public.users first, then neon_auth."user"
  const [publicUser] = await db
    .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${targetEmail}`)
    .limit(1);

  if (publicUser) {
    await db
      .update(schema.users)
      .set({ role: "admin", accountStatus: "active", updatedAt: new Date() })
      .where(eq(schema.users.id, publicUser.id));

    await db.insert(schema.auditLogs).values({
      actorId: "cli:promote-admin",
      action: "admin.user.promoted",
      targetType: "user",
      targetId: publicUser.id,
      metadata: { email: publicUser.email, role: "admin" },
    });

    console.log(`Promoted ${publicUser.email} (${publicUser.id}) to admin.`);
    return;
  }

  const authLookup = await db.execute(sql`
    SELECT id, email, name
    FROM neon_auth."user"
    WHERE lower(email) = ${targetEmail}
    LIMIT 1
  `);

  const authRow = authLookup.rows[0] as { id?: string; email?: string; name?: string } | undefined;
  if (!authRow?.id || !authRow.email) {
    console.error(`No user found for email ${targetEmail}. Sign up at /auth first, then re-run.`);
    process.exit(1);
  }

  await db.insert(schema.users).values({
    id: authRow.id,
    email: authRow.email,
    name: authRow.name ?? authRow.email.split("@")[0] ?? "Admin",
    emailVerified: true,
    role: "admin",
    accountStatus: "active",
  });

  await db.insert(schema.auditLogs).values({
    actorId: "cli:promote-admin",
    action: "admin.user.promoted",
    targetType: "user",
    targetId: authRow.id,
    metadata: { email: authRow.email, role: "admin" },
  });

  console.log(`Synced and promoted ${authRow.email} (${authRow.id}) to admin.`);
}

promoteAdmin()
  .catch((err) => {
    console.error("Failed to promote admin:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
