"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  LogOut,
  UserPlus,
} from "lucide-react";
import { getAuthClient } from "@/lib/auth/client";
import { transferGuestProgress } from "@/lib/guest-progress";
import { BenkyoLogoMark, FujiBlossomArtwork } from "@/components/WashiIllustrations";
import { isAdminRole } from "@/lib/auth/roles";

interface AuthPanelClientProps {
  nextPath: string;
  initialMode?: "signin" | "signup";
  previewDay?: number | null;
  currentUser: {
    email: string;
    name: string;
    role: string;
    accountStatus: string;
    hasCompletedOnboarding: boolean;
    placementDay: number;
  } | null;
}

const STUDY_PILLARS = [
  { step: "01", title: "Listen & Speak", detail: "Short everyday phrases at your pace." },
  { step: "02", title: "Read & Write", detail: "Learn Japanese characters step by step." },
  { step: "03", title: "Practice with Guren", detail: "Guided conversation with instant hints." },
] as const;

/**
 * Email + password Sign-In / Sign-Up workspace in BENKYO's Japanese Washi & Sumi study-journal style.
 */
export function AuthPanelClient({
  nextPath,
  initialMode = "signin",
  previewDay = null,
  currentUser,
}: AuthPanelClientProps) {
  const [mode, setMode] = useState<"signin" | "signup">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  function navigateWithSessionSync(path: string): void {
    const destination = new URL(path, window.location.origin);
    window.location.href = destination.href;
  }

  function extractAuthError(
    err: unknown
  ): { message?: string; code?: string; status?: number } | null {
    if (!err || typeof err !== "object") return null;
    const rec = err as Record<string, unknown>;
    return {
      message:
        err instanceof Error
          ? err.message
          : typeof rec.message === "string"
            ? rec.message
            : undefined,
      code: typeof rec.code === "string" ? rec.code : undefined,
      status: typeof rec.status === "number" ? rec.status : undefined,
    };
  }

  function formatAuthError(
    err: { message?: string; code?: string; status?: number } | null | undefined,
    fallback: string,
    activeMode: "signin" | "signup"
  ): string {
    const resolved = err?.message?.trim() || fallback;
    const code = err?.code?.toUpperCase() ?? "";
    if (
      typeof window !== "undefined" &&
      !window.isSecureContext &&
      (/invalid origin/i.test(resolved) || code === "INVALID_ORIGIN")
    ) {
      return "Sign up and sign in on a local network URL require HTTPS (browsers require HTTPS for secure session cookies and microphone recording). Open localhost or an HTTPS dev URL.";
    }
    if (
      activeMode === "signup" &&
      (/already exists|duplicate|already registered/i.test(resolved) ||
        code.includes("USER_ALREADY_EXISTS"))
    ) {
      return "An account with this email already exists. Switch to Sign In above to open your account.";
    }
    if (
      activeMode === "signin" &&
      (/invalid.*(email|password|credential)|wrong password|unauthorized/i.test(resolved) ||
        code.includes("INVALID_EMAIL_OR_PASSWORD") ||
        code.includes("INVALID_PASSWORD") ||
        err?.status === 401)
    ) {
      return "Incorrect email or password. Double-check your details and try again.";
    }
    return resolved;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccessNote(null);

    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (!normalizedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (mode === "signup" && !trimmedName) {
      setError("Please enter your name so we know how to greet you.");
      return;
    }
    if (password.length < 8) {
      setError("Please enter a password with at least 8 characters.");
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match. Please check and try again.");
      return;
    }

    setLoading(true);

    const safeNext =
      nextPath.startsWith("/") && !nextPath.startsWith("//") && !nextPath.startsWith("/\\")
        ? nextPath
        : "/dashboard";

    try {
      const authClient = await getAuthClient();
      if (mode === "signup") {
        const res = await authClient.signUp.email({
          name: trimmedName,
          email: normalizedEmail,
          password,
        });
        if (res.error) {
          setError(formatAuthError(extractAuthError(res.error), "Unable to create account.", "signup"));
          setLoading(false);
          return;
        }
        setSuccessNote("Account created. Opening your study plan setup...");
        const target =
          safeNext.startsWith("/admin") || safeNext.startsWith("/billing")
            ? safeNext
            : previewDay
              ? `/onboarding?previewDay=${previewDay}`
              : "/onboarding";
        navigateWithSessionSync(target);
        return;
      }

      const res = await authClient.signIn.email({
        email: normalizedEmail,
        password,
      });
      if (res.error) {
        setError(formatAuthError(extractAuthError(res.error), "Invalid email or password.", "signin"));
        setLoading(false);
        return;
      }
      setSuccessNote("Signed in successfully. Opening your study notebook...");
      void fetch("/api/funnel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: "returning_signin" }),
        keepalive: true,
      }).catch(() => null);
      await transferGuestProgress().catch(() => null);
      navigateWithSessionSync(safeNext);
      return;
    } catch (thrownErr) {
      setError(
        formatAuthError(
          extractAuthError(thrownErr),
          "Authentication request failed. Please check your connection and try again.",
          mode
        )
      );
      setLoading(false);
    }
  }

  async function handleSignOut() {
    setLoading(true);
    setError(null);
    try {
      const authClient = await getAuthClient();
      await authClient.signOut();
      navigateWithSessionSync("/auth");
    } catch {
      setError("Unable to sign out cleanly. Refresh the page and try again.");
      setLoading(false);
    }
  }

  if (currentUser) {
    return (
      <section className="mx-auto max-w-lg overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-paper)] animate-step-in">
        <div className="flex items-center justify-between bg-[#17232b] px-6 py-5 text-[#fff9f0]">
          <div className="flex items-center gap-3">
            <BenkyoLogoMark className="h-10 w-10" />
            <div>
              <p className="font-jp text-[11px] tracking-widest text-[#e6ddd2]">学習プロフィール</p>
              <p className="font-serif text-base font-semibold">Signed-In Learner</p>
            </div>
          </div>
          <span className="rounded border border-[#c94a38]/60 bg-[#c94a38]/20 px-2.5 py-1 text-[11px] font-semibold text-[#fff9f0]">
            Active
          </span>
        </div>

        <div className="p-6">
          <h1 className="font-serif text-2xl font-bold text-[var(--text)]">{currentUser.name}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{currentUser.email}</p>

          <dl className="mt-5 space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Role</dt>
              <dd className="font-semibold text-[var(--text)]">{currentUser.role}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Account Status</dt>
              <dd className="font-semibold text-[var(--success)]">{currentUser.accountStatus}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--text-muted)]">Study Plan</dt>
              <dd className="font-semibold text-[var(--text)]">
                {currentUser.hasCompletedOnboarding
                  ? `Started (Day ${currentUser.placementDay})`
                  : "Not set up yet"}
              </dd>
            </div>
          </dl>

          {!currentUser.hasCompletedOnboarding && (
            <Link
              href="/onboarding"
              className="mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[var(--primary)]/30 bg-[var(--primary)]/5 px-4 py-2 text-xs font-semibold text-[var(--primary)] btn-tactile"
            >
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Set Up Your 45-Second Study Plan</span>
            </Link>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Link
              href={`/learn/${currentUser.placementDay}`}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white btn-tactile"
            >
              Continue Day {currentUser.placementDay}
            </Link>
            {isAdminRole(currentUser.role) && (
              <Link
                href="/admin"
                className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2 text-sm font-semibold text-[var(--text)] btn-tactile"
              >
                Admin
              </Link>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm font-semibold text-[var(--text)] hover:border-[var(--danger)] btn-tactile"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-paper)] animate-step-in lg:grid-cols-[1.05fr_1fr]">
      {/* Left Japanese Study-Journal Panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-[#17232b] p-6 text-[#fff9f0] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[#c94a38]"
        />

        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-3">
              <BenkyoLogoMark className="h-11 w-11" />
              <div className="leading-tight">
                <span className="block font-serif text-lg font-semibold tracking-wide">BENKYO</span>
                <span className="block font-serif text-xs italic text-[#e6ddd2]">Shimatsu</span>
              </div>
            </Link>
            <span className="rounded border border-[#c94a38]/60 bg-[#c94a38]/20 px-2.5 py-1 font-jp text-xs font-semibold text-[#fff9f0]">
              勉強ノート
            </span>
          </div>

          <p className="mt-6 font-jp text-sm tracking-widest text-[#e9a395]">ようこそ</p>
          <h2 className="mt-1 font-serif text-2xl font-semibold leading-snug sm:text-3xl">
            Your daily Japanese study notebook.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[#d7cfc4]">
            Save your daily progress, keep your words in memory, and practice speaking with Guren
            across all 60 days.
          </p>

          <ul className="mt-6 space-y-3 border-t border-white/10 pt-5 text-xs">
            {STUDY_PILLARS.map((item) => (
              <li key={item.step} className="flex items-start gap-3">
                <span className="rounded bg-[#c94a38] px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">
                  {item.step}
                </span>
                <div>
                  <p className="font-semibold text-[#fff9f0]">{item.title}</p>
                  <p className="text-[#c8c0b4]">{item.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Subtle Washi Mount Fuji & Sakura Accent */}
        <div className="pointer-events-none relative mt-6 hidden h-32 opacity-35 sm:block">
          <FujiBlossomArtwork className="h-full w-full object-contain object-bottom" />
        </div>
      </aside>

      {/* Right Washi Paper Form Panel */}
      <div className="p-6 sm:p-8">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
            <span className="font-jp mr-1.5 text-[var(--accent)]">入口</span>
            Learner Account
          </p>
          {previewDay && (
            <span className="rounded bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary)]">
              Saving Day {previewDay}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
              setSuccessNote(null);
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold btn-tactile ${
              mode === "signin"
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setSuccessNote(null);
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold btn-tactile ${
              mode === "signup"
                ? "bg-[var(--surface)] text-[var(--primary)] shadow-xs"
                : "text-[var(--text-muted)]"
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create Account</span>
          </button>
        </div>

        <h1 className="mt-5 font-serif text-2xl font-bold text-[var(--text)]">
          {mode === "signin" ? "Welcome back" : "Save your progress"}
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          {mode === "signup"
            ? "Create a free account to save your lessons and pick a starting day that fits you."
            : "Sign in to pick up your Japanese study right where you left off."}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3.5">
          {mode === "signup" && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--text)]">
                Your Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sunny"
                className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--text)]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Password
              </label>
              {mode === "signup" && (
                <span className="text-[11px] text-[var(--text-muted)]">At least 8 characters</span>
              )}
            </div>
            <div className="relative mt-1">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-2 pl-3 pr-11 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mode === "signup" && (
            <div>
              <label htmlFor="auth-confirm-password" className="block text-xs font-semibold text-[var(--text)]">Confirm password</label>
              <input id="auth-confirm-password" type={showPassword ? "text" : "password"} required autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)]" />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {successNote && (
            <div className="flex items-start gap-2 rounded-md border border-[var(--success)]/40 bg-[var(--success)]/10 p-3 text-xs text-[var(--success)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successNote}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-60 btn-tactile"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{mode === "signin" ? "Sign In" : "Create Account & Personalize"}</span>
          </button>
        </form>

        <div className="mt-5 border-t border-[var(--border)] pt-4 text-center">
          <p className="text-xs text-[var(--text-muted)]">
            Want to set up your study plan before creating an account?{" "}
            <Link href="/onboarding" className="font-semibold text-[var(--primary)] hover:underline">
              Preview 45-second setup
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
