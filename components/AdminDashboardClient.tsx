"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import type { BillingPolicyView, ProductCatalogView } from "@/db/queries";
import {
  getDiscoveryLabel,
  getExperienceLabel,
  getFocusLabel,
  getGoalLabel,
} from "@/lib/onboarding";
import { formatNgnFromKobo } from "@/lib/payments/verify";

interface CurriculumQaRow {
  id: number;
  dayNumber: number;
  moduleNumber: number;
  title: string;
  publishStatus: string;
  isFreeTier: boolean;
  isCheckpoint: boolean;
  vocabCount: number;
  turnCount: number;
  exerciseCount: number;
  answerKeyCount: number;
  audioCount: number;
}

interface OnboardingInsightsData {
  totalResponses: number;
  avgDailyMinutes: number;
  byGoal: Array<{ key: string; count: number }>;
  byExperience: Array<{ key: string; count: number }>;
  byFocus: Array<{ key: string; count: number }>;
  byDiscovery: Array<{ key: string; count: number }>;
  recentNotes: Array<{
    id: number;
    goal: string;
    note: string;
    recommendedDay: number;
    completedAt: string;
  }>;
}

interface FunnelMetricsData {
  guestLessonVisitors: number;
  previewSignups: number;
  postPreviewLearners: number;
  directSignups: number;
  returningSignins: number;
  previewConversionPct: number;
}

interface AdminDashboardClientProps {
  initialPolicy: BillingPolicyView;
  initialProduct: ProductCatalogView;
  telemetry: {
    usersCount: number;
    activeEntitlementsCount: number;
    completedLessonsCount: number;
    roleplaySessionsCount: number;
    verifiedPaymentsCount: number;
    onboardingCount: number;
  };
  funnel: FunnelMetricsData;
  onboardingInsights: OnboardingInsightsData;
  initialCurriculum: CurriculumQaRow[];
  recentLogs: Array<{
    id: number;
    actorId: string;
    action: string;
    targetType: string;
    targetId: string;
    createdAt: string;
  }>;
}

/**
 * Operational Admin Console:
 * 1. Launch-free / Paywall feature flag toggle (Days 1-60 open vs Days 7-60 NGN locked)
 * 2. Authoritative NGN product pricing editor
 * 3. Acquisition & Preview-to-Signup Funnel Analytics
 * 4. Learner Research & Product Direction Telemetry from Onboarding
 * 5. 60-day curriculum QA & publish status matrix
 */
export function AdminDashboardClient({
  initialPolicy,
  initialProduct,
  telemetry,
  funnel,
  onboardingInsights,
  initialCurriculum,
  recentLogs,
}: AdminDashboardClientProps) {
  const [paywallEnabled, setPaywallEnabled] = useState(initialPolicy.paywallEnabled);
  const [launchPromoLabel, setLaunchPromoLabel] = useState(initialPolicy.launchPromoLabel);
  const [priceNgnNaira, setPriceNgnNaira] = useState(Math.round(initialProduct.priceNgnKobo / 100));
  const [productActive, setProductActive] = useState(initialProduct.isActive);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const [curriculum, setCurriculum] = useState<CurriculumQaRow[]>(initialCurriculum);
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "published">("all");
  const [updatingDay, setUpdatingDay] = useState<number | "bulk" | null>(null);
  const [curriculumNotice, setCurriculumNotice] = useState<string | null>(null);

  async function savePolicyAndPricing(nextPaywallValue = paywallEnabled) {
    setSavingSettings(true);
    setSettingsFeedback(null);

    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paywallEnabled: nextPaywallValue,
          launchPromoLabel,
          priceNgnNaira: Number.isFinite(priceNgnNaira) ? Math.max(0, Math.round(priceNgnNaira)) : 0,
          productActive,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setSettingsFeedback({
          kind: "error",
          text: data.error ?? "Failed to update settings.",
        });
        return;
      }

      setPaywallEnabled(nextPaywallValue);
      setSettingsFeedback({
        kind: "success",
        text: nextPaywallValue
          ? "Paywall enabled: Days 7-60 now require an NGN entitlement."
          : "Launch Open Access active: all 60 days remain open free for learner testing.",
      });
    } catch {
      setSettingsFeedback({
        kind: "error",
        text: "Network error while saving feature flag settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function toggleDayPublishStatus(row: CurriculumQaRow) {
    const nextStatus = row.publishStatus === "published" ? "draft" : "published";
    setUpdatingDay(row.dayNumber);
    setCurriculumNotice(null);
    try {
      const response = await fetch("/api/admin/curriculum", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "single",
          dayNumber: row.dayNumber,
          publishStatus: nextStatus,
        }),
      });
      if (!response.ok) {
        setCurriculumNotice(`Unable to update Day ${row.dayNumber}.`);
        return;
      }
      setCurriculum((prev) =>
        prev.map((item) =>
          item.dayNumber === row.dayNumber ? { ...item, publishStatus: nextStatus } : item
        )
      );
      setCurriculumNotice(`Day ${row.dayNumber} updated to ${nextStatus}.`);
    } catch {
      setCurriculumNotice(`Network error updating Day ${row.dayNumber}.`);
    } finally {
      setUpdatingDay(null);
    }
  }

  async function bulkPublishAll(publishStatus: "published" | "draft") {
    setUpdatingDay("bulk");
    setCurriculumNotice(null);
    try {
      const response = await fetch("/api/admin/curriculum", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "bulk_all",
          publishStatus,
        }),
      });
      if (!response.ok) {
        setCurriculumNotice("Unable to apply bulk curriculum status update.");
        return;
      }
      setCurriculum((prev) => prev.map((item) => ({ ...item, publishStatus })));
      setCurriculumNotice(`All 60 lessons marked as ${publishStatus}.`);
    } catch {
      setCurriculumNotice("Network error during bulk curriculum update.");
    } finally {
      setUpdatingDay(null);
    }
  }

  const visibleCurriculum = curriculum.filter((row) =>
    statusFilter === "all" ? true : row.publishStatus === statusFilter
  );

  return (
    <div className="space-y-6">
      {/* Telemetry Strip */}
      <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Registered Users", value: telemetry.usersCount },
          { label: "Onboarding Surveys", value: telemetry.onboardingCount },
          { label: "Active Entitlements", value: telemetry.activeEntitlementsCount },
          { label: "Lessons Passed", value: telemetry.completedLessonsCount },
          { label: "Roleplay Sessions", value: telemetry.roleplaySessionsCount },
          { label: "Verified Payments", value: telemetry.verifiedPaymentsCount },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <p className="text-xs font-medium text-[var(--text-muted)]">{metric.label}</p>
            <p className="mt-1 text-2xl font-bold text-[var(--text)]">{metric.value}</p>
          </div>
        ))}
      </section>

      {/* Feature Flag & NGN Pricing Control */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">
                Launch Feature Flag: Paywall Gate
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Keep Days 1-60 unlocked during your first 3 months of user-journey testing, then flip
                the NGN paywall on whenever ready.
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                paywallEnabled
                  ? "bg-[var(--accent)]/10 text-[var(--accent)]"
                  : "bg-[var(--success)]/10 text-[var(--success)]"
              }`}
            >
              {paywallEnabled ? (
                <>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Paywall Active (Days 7-60 Locked)</span>
                </>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Launch Free Mode (Days 1-60 Open)</span>
                </>
              )}
            </span>
          </div>

          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
              <div>
                <p className="text-sm font-semibold text-[var(--text)]">
                  Enforce Paywall on Days 7-60
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Off = open testing for all learners. On = requires Paystack or Flutterwave unlock.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={paywallEnabled}
                disabled={savingSettings}
                onClick={() => void savePolicyAndPricing(!paywallEnabled)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-60 ${
                  paywallEnabled ? "bg-[var(--success)]" : "bg-[var(--accent)]"
                }`}
              >
                {savingSettings ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : paywallEnabled ? (
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Lock className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {paywallEnabled
                    ? "Switch to Free Launch Mode"
                    : "Turn On Paywall Gate"}
                </span>
              </button>
            </div>

            <div>
              <label
                htmlFor="promo-label-input"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Public Promo / Access Banner Copy
              </label>
              <input
                id="promo-label-input"
                type="text"
                value={launchPromoLabel}
                onChange={(e) => setLaunchPromoLabel(e.target.value)}
                maxLength={140}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-[var(--text)]">NGN Programme Pricing</h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Stored in kobo inside Neon `products` (`full_course_60d`). Paystack & Flutterwave read
            only this server figure.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="ngn-price-input"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Full Programme Price (NGN)
              </label>
              <input
                id="ngn-price-input"
                type="number"
                min={0}
                step={500}
                value={priceNgnNaira}
                onChange={(e) => setPriceNgnNaira(Number(e.target.value))}
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
              />
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Displayed checkout rate: <strong>{formatNgnFromKobo(priceNgnNaira * 100)}</strong>{" "}
                ({priceNgnNaira * 100} kobo)
              </p>
            </div>

            <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-sm text-[var(--text)]">
              <input
                type="checkbox"
                checked={productActive}
                onChange={(e) => setProductActive(e.target.checked)}
                className="h-4 w-4 rounded border-[var(--border)]"
              />
              <span>Product active in server catalog</span>
            </label>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void savePolicyAndPricing(paywallEnabled)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Save Feature Flag & NGN Price</span>
            </button>

            {settingsFeedback && (
              <div
                className={`flex items-start gap-2 rounded-md border p-3 text-xs ${
                  settingsFeedback.kind === "success"
                    ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--text)]"
                    : "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--text)]"
                }`}
              >
                {settingsFeedback.kind === "success" ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                )}
                <span>{settingsFeedback.text}</span>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Acquisition & Preview-to-Signup Funnel */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Acquisition & Preview-to-Signup Funnel
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Separates Days 1-2 guest preview conversions from direct signups and returning
              sign-ins via server-verified funnel_events telemetry.
            </p>
          </div>
          <span className="rounded bg-[var(--success)]/10 px-2.5 py-1 text-xs font-semibold text-[var(--success)]">
            Preview-to-signup rate: {funnel.previewConversionPct}%
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Guest Preview Visitors",
              value: funnel.guestLessonVisitors,
              hint: "Unique visitors opening Day 1-2",
            },
            {
              label: "Preview-to-Signup",
              value: funnel.previewSignups,
              hint: "Signed up after preview",
            },
            {
              label: "Post-Preview Active",
              value: funnel.postPreviewLearners,
              hint: "Continued learning after signup",
            },
            {
              label: "Direct Signups",
              value: funnel.directSignups,
              hint: "Registered without guest preview",
            },
            {
              label: "Returning Sign-ins",
              value: funnel.returningSignins,
              hint: "Completed sign-in sessions",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5"
            >
              <p className="text-xs font-medium text-[var(--text-muted)]">{item.label}</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text)]">{item.value}</p>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{item.hint}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Onboarding Product Direction Telemetry */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Learner Intent & Product Direction Telemetry
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Aggregated from /onboarding responses to measure why learners join and which
              modalities to expand next.
            </p>
          </div>
          <span className="rounded bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--primary)]">
            {onboardingInsights.totalResponses} response(s) - Avg target{" "}
            {onboardingInsights.avgDailyMinutes} min/day
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {(
            [
              {
                heading: "Primary Motivations",
                items: onboardingInsights.byGoal,
                labelFn: getGoalLabel,
              },
              {
                heading: "Experience Levels",
                items: onboardingInsights.byExperience,
                labelFn: getExperienceLabel,
              },
              {
                heading: "Preferred Method",
                items: onboardingInsights.byFocus,
                labelFn: getFocusLabel,
              },
              {
                heading: "Discovery Sources",
                items: onboardingInsights.byDiscovery,
                labelFn: getDiscoveryLabel,
              },
            ] as const
          ).map((group) => (
            <div
              key={group.heading}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5"
            >
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                {group.heading}
              </h3>
              {group.items.length === 0 ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">No responses recorded yet.</p>
              ) : (
                <ul className="mt-2.5 space-y-2 text-xs">
                  {group.items.map((item) => {
                    const pct =
                      onboardingInsights.totalResponses > 0
                        ? Math.round((item.count / onboardingInsights.totalResponses) * 100)
                        : 0;
                    return (
                      <li key={item.key}>
                        <div className="flex justify-between gap-2 font-medium text-[var(--text)]">
                          <span className="truncate">{group.labelFn(item.key)}</span>
                          <span className="shrink-0 font-mono text-[var(--primary)]">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            className="h-full rounded-full bg-[var(--primary)]"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))}
        </div>

        {onboardingInsights.recentNotes.length > 0 && (
          <div className="mt-4 border-t border-[var(--border)] pt-3">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Recent Learner Reason Notes
            </h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {onboardingInsights.recentNotes.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs"
                >
                  <span className="font-semibold text-[var(--primary)]">
                    {getGoalLabel(entry.goal)} (Day {entry.recommendedDay}):
                  </span>{" "}
                  <span className="text-[var(--text)]">{entry.note}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Curriculum QA Matrix */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              60-Day Curriculum QA Matrix
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Verify vocabulary, dialogue turns, exercises, and isolated answer-key counts per day.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "draft", "published"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                  statusFilter === filter
                    ? "bg-[var(--primary)] text-white"
                    : "border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]"
                }`}
              >
                {filter}
              </button>
            ))}
            <button
              type="button"
              disabled={updatingDay === "bulk"}
              onClick={() => void bulkPublishAll("published")}
              className="min-h-[36px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--success)] hover:bg-[var(--surface-muted)] disabled:opacity-60"
            >
              Publish All 60 Days
            </button>
          </div>
        </div>

        {curriculumNotice && (
          <p className="mt-3 rounded-md bg-[var(--surface-muted)] px-3 py-2 text-xs font-medium text-[var(--text)]">
            {curriculumNotice}
          </p>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--text-muted)]">
                <th className="py-2 pr-3 font-semibold">Day</th>
                <th className="py-2 pr-3 font-semibold">Lesson</th>
                <th className="py-2 pr-3 font-semibold">Vocab</th>
                <th className="py-2 pr-3 font-semibold">Turns</th>
                <th className="py-2 pr-3 font-semibold">Exercises / Keys</th>
                <th className="py-2 pr-3 font-semibold">Audio</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {visibleCurriculum.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--bg)]">
                  <td className="py-2.5 pr-3 font-semibold text-[var(--primary)]">
                    M{row.moduleNumber} - D{row.dayNumber}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Link
                      href={`/learn/${row.dayNumber}`}
                      className="inline-flex items-center gap-1 font-medium text-[var(--text)] hover:text-[var(--primary)] hover:underline"
                    >
                      <span>{row.title}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 text-[var(--text-muted)]">{row.vocabCount}</td>
                  <td className="py-2.5 pr-3 text-[var(--text-muted)]">{row.turnCount}</td>
                  <td className="py-2.5 pr-3 text-[var(--text-muted)]">
                    {row.exerciseCount} / {row.answerKeyCount}
                  </td>
                  <td className="py-2.5 pr-3 text-[var(--text-muted)]">{row.audioCount}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`inline-block rounded px-2 py-0.5 font-semibold ${
                        row.publishStatus === "published"
                          ? "bg-[var(--success)]/10 text-[var(--success)]"
                          : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                      }`}
                    >
                      {row.publishStatus}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      disabled={updatingDay === row.dayNumber}
                      onClick={() => void toggleDayPublishStatus(row)}
                      className="min-h-[32px] rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] disabled:opacity-50"
                    >
                      {row.publishStatus === "published" ? "Set Draft" : "Publish"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Audit Log */}
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-bold text-[var(--text)]">Recent Admin Audit Logs</h2>
        {recentLogs.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--text-muted)]">No admin audit events recorded yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {recentLogs.map((log) => (
              <li
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2"
              >
                <div>
                  <span className="font-semibold text-[var(--text)]">{log.action}</span>{" "}
                  <span className="text-[var(--text-muted)]">
                    on {log.targetType}:{log.targetId}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
