import Link from "next/link";
import { Lock, ShieldAlert, Terminal } from "lucide-react";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { getAdminDashboardData } from "@/db/queries";
import { getActiveUserSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getActiveUserSession();

  if (!session) {
    return (
      <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 text-center">
        <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--primary)]">
          <Lock className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-[var(--text)]">Admin Sign-In Required</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          Sign in with your administrator account to manage the Paywall feature flag, NGN pricing,
          and 60-day curriculum QA.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Link
            href="/auth?next=/admin"
            className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white"
          >
            Sign In to Admin
          </Link>
        </div>
      </section>
    );
  }

  if (!isAdminRole(session.role) || session.accountStatus !== "active") {
    return (
      <section className="mx-auto max-w-xl rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <h1 className="text-lg font-bold text-[var(--text)]">Admin Role Required</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Signed in as <strong>{session.email}</strong> (role: <code>{session.role}</code>). For
              security, admin elevation is restricted to the server CLI.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 font-mono text-xs text-[var(--text)]">
              <Terminal className="h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
              <span>yarn admin:promote {session.email}</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const data = await getAdminDashboardData();

  return (
    <div className="space-y-6">
      <section className="admin-heading rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
          BENKYO Shimatsu Operations
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[var(--text)]">
          Admin dashboard
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Manage access, pricing and curriculum. Signed in as {session.email}.
        </p>
      </section>

      <AdminDashboardClient
        initialPolicy={data.policy}
        initialProduct={data.product}
        telemetry={data.telemetry}
        funnel={data.funnel}
        onboardingInsights={data.onboardingInsights}
        initialCurriculum={data.curriculum}
        recentLogs={data.recentLogs}
      />
    </div>
  );
}
