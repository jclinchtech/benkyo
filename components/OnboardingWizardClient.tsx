"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Loader2,
  Sparkles,
  Target,
} from "lucide-react";
import {
  DAILY_TARGETS,
  DISCOVERY_SOURCES,
  EXPERIENCE_LEVELS,
  PREFERRED_FOCUSES,
  PRIMARY_GOALS,
  SCRIPT_COMFORTS,
  computeRecommendedDay,
  getGoalLabel,
  type OnboardingSurveyInput,
} from "@/lib/onboarding";
import { transferGuestProgress } from "@/lib/guest-progress";

interface OnboardingWizardClientProps {
  isSignedIn: boolean;
  userName?: string | null;
  initialProfile?: Partial<OnboardingSurveyInput> | null;
  previewDayParam?: number | null;
  launchPromoActive?: boolean;
  hasActiveEntitlement?: boolean;
}

/**
 * 4-step progressive learner onboarding flow modeled on Duolingo/Busuu/LingoDeer:
 * captures motivation, prior skill, script comfort, study rhythm, and discovery source
 * to personalize the learner's Day 1..60 path while logging structured telemetry to Neon.
 */
export function OnboardingWizardClient({
  isSignedIn,
  userName,
  initialProfile,
  previewDayParam = null,
}: OnboardingWizardClientProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [primaryGoal, setPrimaryGoal] = useState<OnboardingSurveyInput["primaryGoal"]>(
    initialProfile?.primaryGoal ?? "travel_japan"
  );
  const [reasonNote, setReasonNote] = useState(initialProfile?.reasonNote ?? "");
  const [experienceLevel, setExperienceLevel] = useState<OnboardingSurveyInput["experienceLevel"]>(
    initialProfile?.experienceLevel ?? "complete_beginner"
  );
  const [scriptComfort, setScriptComfort] = useState<OnboardingSurveyInput["scriptComfort"]>(
    initialProfile?.scriptComfort ?? "learning_kana"
  );
  const [preferredFocus, setPreferredFocus] = useState<OnboardingSurveyInput["preferredFocus"]>(
    initialProfile?.preferredFocus ?? "balanced_all"
  );
  const [dailyMinutesTarget, setDailyMinutesTarget] = useState<10 | 15 | 20 | 30>(
    initialProfile?.dailyMinutesTarget ?? 15
  );
  const [discoverySource, setDiscoverySource] = useState<OnboardingSurveyInput["discoverySource"]>(
    initialProfile?.discoverySource ?? "direct_other"
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guestDay, setGuestDay] = useState<number | null>(null);
  const [transferFailed, setTransferFailed] = useState(false);
  const [completedResult, setCompletedResult] = useState<{
    recommendedDay: number;
    linkedToAccount: boolean;
  } | null>(null);

  const previewDay = computeRecommendedDay(experienceLevel);

  // Retryable transfer keeps guest activity on the device until the server accepts it.
  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    void transferGuestProgress().then((result) => {
      if (!active) return;
      setGuestDay(result.lastDay);
      setTransferFailed(!result.ok);
    });
    return () => { active = false; };
  }, [isSignedIn]);

  async function submitOnboarding() {
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryGoal,
          reasonNote,
          experienceLevel,
          scriptComfort,
          preferredFocus,
          dailyMinutesTarget,
          discoverySource,
        }),
      });
      const data = (await response.json()) as {
        recommendedDay?: number;
        linkedToAccount?: boolean;
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not save onboarding profile. Please retry.");
        return;
      }

      setCompletedResult({
        recommendedDay: data.recommendedDay ?? previewDay,
        linkedToAccount: Boolean(data.linkedToAccount),
      });
    } catch {
      setError("Network error while saving your study blueprint. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  if (completedResult) {
    const resumePreviewDay = guestDay ?? previewDayParam;
    const romajiQuery = scriptComfort === "kana_confident" ? "0" : "1";
    const accessNote = "All 60 days are free for every account.";

    return (
      <section className="mx-auto max-w-2xl rounded-xl p-6 sm:p-8 washi-card animate-step-in">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success)]/10 px-3 py-1 text-xs font-semibold text-[var(--success)]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Study Blueprint Ready</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--text)]">
          {userName ? `${userName}, your Japanese path starts at Day ${completedResult.recommendedDay}` : `Your Japanese path starts at Day ${completedResult.recommendedDay}`}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          Thanks for sharing your goals. {accessNote}
        </p>

        <dl className="mt-5 grid gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-[var(--text-muted)]">Primary Goal</dt>
            <dd className="mt-0.5 font-semibold text-[var(--text)]">{getGoalLabel(primaryGoal)}</dd>
          </div>
          <div>
            <dt className="text-[var(--text-muted)]">Daily Rhythm</dt>
            <dd className="mt-0.5 font-semibold text-[var(--text)]">{dailyMinutesTarget} min / day</dd>
          </div>
          <div>
            <dt className="text-[var(--text-muted)]">Recommended Day</dt>
            <dd className="mt-0.5 font-semibold text-[var(--primary)]">
              Day {completedResult.recommendedDay}
            </dd>
          </div>
        </dl>

        {isSignedIn && resumePreviewDay !== null && (
          <div className="mt-4 rounded-lg border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-3 text-xs text-[var(--text)]">
            <strong>Preview progress carried over:</strong> your Day {resumePreviewDay} activity stays
            saved on your account whether you resume Day {resumePreviewDay} or jump straight into
            recommended Day {completedResult.recommendedDay}.
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={`/learn/${completedResult.recommendedDay}?romaji=${romajiQuery}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white btn-tactile"
          >
            <span>Start Recommended Day {completedResult.recommendedDay}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          {isSignedIn &&
            resumePreviewDay !== null &&
            resumePreviewDay !== completedResult.recommendedDay && (
              <Link
                href={`/learn/${resumePreviewDay}?romaji=${romajiQuery}`}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
              >
                <span>Resume Preview Day {resumePreviewDay}</span>
              </Link>
            )}

          {!isSignedIn && (
            <Link
              href={`/auth?mode=signup&next=/learn/${completedResult.recommendedDay}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
            >
              <span>Create Free Account to Save Progress</span>
            </Link>
          )}
        </div>
        {transferFailed && (
          <div role="alert" className="mt-4 text-sm text-[var(--danger)]">
            Your preview progress is still on this device and could not be saved to your account.{' '}
            <button type="button" className="underline" onClick={() => void transferGuestProgress().then((result) => { setGuestDay(result.lastDay); setTransferFailed(!result.ok); })}>Retry saving</button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="onboarding-panel mx-auto max-w-2xl rounded-xl p-6 sm:p-8 washi-card">
      {/* Step Header & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Your study path</span>
        </span>
        <span className="text-xs font-semibold text-[var(--text-muted)]">Step {step} of 4</span>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1.5" aria-label="Onboarding progress">
        {[1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className={`h-1.5 rounded-full transition-colors ${
              index <= step ? "bg-[var(--primary)]" : "bg-[var(--surface-muted)]"
            }`}
          />
        ))}
      </div>

      {/* Step 1: Reason & Motivation */}
      {step === 1 && (
        <div key="step-1" className="mt-6 space-y-4 animate-step-in">
          <div>
            <h1 className="text-xl font-bold text-[var(--text)] sm:text-2xl">
              What brings you to Japanese right now?
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Choose the reason that best describes your goal.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {PRIMARY_GOALS.map((goal) => {
              const selected = primaryGoal === goal.id;
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setPrimaryGoal(goal.id)}
                  className={`rounded-lg border p-3.5 text-left btn-tactile ${
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <p className="text-sm font-bold text-[var(--text)]">{goal.label}</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{goal.detail}</p>
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="reason-note" className="block text-xs font-semibold text-[var(--text)]">
              Anything specific sparking your interest? (optional)
            </label>
            <input
              id="reason-note"
              type="text"
              maxLength={240}
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder="Example: Visiting Tokyo in October, or practicing polite spoken Japanese"
              className="mt-1.5 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>
        </div>
      )}

      {/* Step 2: Experience & Script Comfort */}
      {step === 2 && (
        <div key="step-2" className="mt-6 space-y-5 animate-step-in">
          <div>
            <h1 className="text-xl font-bold text-[var(--text)] sm:text-2xl">
              How familiar are you with Japanese?
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              We use this to place you cleanly without repeating basics you already know.
            </p>
          </div>

          <div className="space-y-2">
            {EXPERIENCE_LEVELS.map((lvl) => {
              const selected = experienceLevel === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setExperienceLevel(lvl.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3.5 text-left btn-tactile ${
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div>
                    <p className="text-sm font-bold text-[var(--text)]">{lvl.label}</p>
                    <p className="mt-0.5 text-xs text-[var(--text-muted)]">{lvl.detail}</p>
                  </div>
                  <span className="shrink-0 rounded bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--primary)]">
                    Day {lvl.recommendedDay}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Reading & Script Comfort
            </p>
            <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
              {SCRIPT_COMFORTS.map((opt) => {
                const selected = scriptComfort === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScriptComfort(opt.id)}
                    className={`rounded-lg border p-3 text-left btn-tactile ${
                      selected
                        ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--bg)]"
                    }`}
                  >
                    <p className="text-xs font-bold text-[var(--text)]">{opt.label}</p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{opt.detail}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Preferred Modality & Daily Rhythm */}
      {step === 3 && (
        <div key="step-3" className="mt-6 space-y-5 animate-step-in">
          <div>
            <h1 className="text-xl font-bold text-[var(--text)] sm:text-2xl">
              How do you like learning best?
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              BENKYO integrates Voice, Text, and Q&A every day. Tell us which pillar excites you
              most.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {PREFERRED_FOCUSES.map((focus) => {
              const selected = preferredFocus === focus.id;
              return (
                <button
                  key={focus.id}
                  type="button"
                  onClick={() => setPreferredFocus(focus.id)}
                  className={`rounded-lg border p-3.5 text-left btn-tactile ${
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)]/5 ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <p className="text-sm font-bold text-[var(--text)]">{focus.label}</p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">{focus.detail}</p>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Daily Study Goal</span>
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {DAILY_TARGETS.map((mins) => {
                const selected = dailyMinutesTarget === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDailyMinutesTarget(mins)}
                    className={`min-h-[48px] rounded-lg border px-2 py-2 text-center text-xs font-bold btn-tactile ${
                      selected
                        ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
                    }`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Discovery Attribution & Confirm */}
      {step === 4 && (
        <div key="step-4" className="mt-6 space-y-5 animate-step-in">
          <div>
            <h1 className="text-xl font-bold text-[var(--text)] sm:text-2xl">
              Last quick detail: how did you find us?
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              Helps us understand where Japanese learners discover BENKYO Shimatsu during our
              open-access launch.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {DISCOVERY_SOURCES.map((src) => {
              const selected = discoverySource === src.id;
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => setDiscoverySource(src.id)}
                  className={`min-h-[44px] rounded-lg border px-3 py-2 text-xs font-semibold btn-tactile ${
                    selected
                      ? "border-[var(--primary)] bg-[var(--primary)]/5 text-[var(--primary)] ring-1 ring-[var(--primary)]"
                      : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
                  }`}
                >
                  {src.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--primary)]">
              <Target className="h-4 w-4" aria-hidden="true" />
              <span>Preview: Starting at Day {previewDay} ({dailyMinutesTarget} min/day)</span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Goal: {getGoalLabel(primaryGoal)}. All 60 days are currently open free during launch.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--text)]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
          <span>{error}</span>
        </div>
      )}

      {/* Navigation Footer */}
      <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
        {step > 1 ? (
          <button
            type="button"
            disabled={submitting}
            onClick={() => setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] btn-tactile"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back</span>
          </button>
        ) : (
          <Link
            href="/learn/1"
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] hover:underline"
          >
            Skip straight to Day 1
          </Link>
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
          >
            <span>Continue</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void submitOnboarding()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 btn-tactile"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Save & Launch My Path</span>
          </button>
        )}
      </div>
    </section>
  );
}
