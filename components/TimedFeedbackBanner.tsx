"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export interface TimedFeedbackBannerProps {
  variant: "error" | "success" | "info";
  message: string | null | undefined;
  onDismiss: () => void;
  durationMs?: number;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Accessible alert/status banner that automatically clears after `durationMs` (default 5s)
 * with a crisp reverse countdown progress bar at the bottom edge.
 */
export function TimedFeedbackBanner({
  variant,
  message,
  onDismiss,
  durationMs = 5000,
  className = "",
  children,
}: TimedFeedbackBannerProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, durationMs);
    return () => clearTimeout(timer);
  }, [message, variant, durationMs, onDismiss]);

  if (!message) return null;

  const isError = variant === "error";
  const isSuccess = variant === "success";

  const wrapperClasses = isError
    ? "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"
    : isSuccess
      ? "border-[var(--success)]/35 bg-[var(--success)]/10 text-[var(--text)]"
      : "border-[var(--primary)]/30 bg-[var(--surface-muted)] text-[var(--text)]";

  const barColor = isError
    ? "bg-[var(--danger)]"
    : isSuccess
      ? "bg-[var(--success)]"
      : "bg-[var(--primary)]";

  return (
    <div
      key={`${variant}:${message}`}
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      className={`relative overflow-hidden rounded-lg border p-3 pb-3.5 text-xs animate-step-in ${wrapperClasses} ${className}`}
    >
      <div className="flex items-start gap-2 pr-6">
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" aria-hidden="true" />
        ) : isSuccess ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className={isSuccess ? "font-semibold text-[var(--success)]" : "font-medium"}>
            {message}
          </p>
          {children}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="absolute right-2 top-2 inline-flex h-6 w-6 items-center justify-center rounded text-current/70 hover:bg-black/5 hover:text-current"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-black/10"
      >
        <div
          className={`h-full w-full ${barColor} feedback-countdown-bar`}
          style={{ animationDuration: `${durationMs}ms` }}
        />
      </div>
    </div>
  );
}
