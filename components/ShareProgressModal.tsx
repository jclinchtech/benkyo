"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2, X } from "lucide-react";
import { TimedFeedbackBanner } from "@/components/TimedFeedbackBanner";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";
import {
  buildProgressShareText,
  buildReviewCardShareText,
  DEFAULT_SHARE_PROMPT_SETTINGS,
  disableSharePromptNever,
  markSharePromptCompleted,
  readSharePromptSettings,
  SHARE_PROMPT_CHANGED_EVENT,
  shouldShowSharePrompt,
  snoozeSharePrompt,
  type SharePromptSettings,
} from "@/lib/share/progress-share";

export type SharePayloadInput =
  | {
      kind: "progress";
      completedCount: number;
      currentDay: number;
      lessonTitle?: string;
      reviewCardCount?: number;
    }
  | {
      kind: "card";
      frontJapanese: string;
      frontKana?: string | null;
      frontRomaji?: string | null;
      backEnglish: string;
    };

function subscribeShareStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SHARE_PROMPT_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SHARE_PROMPT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function buildSharePayload(target: SharePayloadInput) {
  return target.kind === "progress"
    ? buildProgressShareText({
        completedCount: target.completedCount,
        currentDay: target.currentDay,
        lessonTitle: target.lessonTitle,
        reviewCardCount: target.reviewCardCount,
      })
    : buildReviewCardShareText({
        frontJapanese: target.frontJapanese,
        frontKana: target.frontKana,
        frontRomaji: target.frontRomaji,
        backEnglish: target.backEnglish,
      });
}

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  target: SharePayloadInput;
}

export function ShareProgressDialog({ open, onClose, target }: ShareDialogProps) {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const shareData = buildSharePayload(target);

  async function handleNativeShare() {
    setErrorMsg(null);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareData.title,
          text: shareData.text,
          url: shareData.url,
        });
        setStatusMsg("Shared successfully.");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await handleCopy();
  }

  async function handleCopy() {
    setErrorMsg(null);
    try {
      await navigator.clipboard.writeText(shareData.text);
      setCopied(true);
      setStatusMsg("Share message copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMsg("Clipboard access blocked by browser. Highlight and copy the preview text below.");
    }
  }

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareData.text)}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(shareData.text)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl animate-step-in">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[#141E25] px-5 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-2.5">
            <BenkyoLogoMark className="h-8 w-8" />
            <div>
              <h2 id="share-dialog-title" className="font-serif text-base font-bold">
                {target.kind === "progress" ? "Share Study Progress" : "Share Japanese Card"}
              </h2>
              <p className="text-[11px] text-[#D6CBBF]">BENKYO Shimatsu</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#FAF8F4]/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Washi Visual Card Preview */}
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-4">
            {target.kind === "progress" ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
                  60-Day Japanese Path
                </p>
                <p className="font-serif text-2xl font-bold text-[var(--text)]">
                  {target.completedCount} / 60 Days Complete
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Up next: Day {target.currentDay}
                  {target.lessonTitle ? ` - ${target.lessonTitle}` : ""}
                </p>
              </div>
            ) : (
              <div className="space-y-1 text-center">
                <p className="font-jp text-3xl font-bold text-[var(--text)]">
                  {target.frontJapanese}
                </p>
                {target.frontRomaji && (
                  <p className="font-mono text-xs text-[var(--primary)]">{target.frontRomaji}</p>
                )}
                <p className="pt-1 text-sm font-semibold text-[var(--text)]">
                  {target.backEnglish}
                </p>
              </div>
            )}
          </div>

          <p className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs leading-relaxed text-[var(--text)] select-all">
            {shareData.text}
          </p>

          <TimedFeedbackBanner
            variant="error"
            message={errorMsg}
            onDismiss={() => setErrorMsg(null)}
          />
          <TimedFeedbackBanner
            variant="success"
            message={statusMsg}
            onDismiss={() => setStatusMsg(null)}
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 btn-tactile"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share Now</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              )}
              <span>{copied ? "Copied" : "Copy Text"}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
            >
              WhatsApp
            </a>

            <a
              href={xUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 inline-flex min-h-[40px] items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
            >
              Post on X
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShareProgressButtonProps {
  target: SharePayloadInput;
  label?: string;
  className?: string;
}

export function ShareProgressButton({
  target,
  label = "Share Progress",
  className = "",
}: ShareProgressButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3.5 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)] btn-tactile ${className}`}
      >
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </button>
      <ShareProgressDialog open={open} onClose={() => setOpen(false)} target={target} />
    </>
  );
}

interface SharePromptBannerProps {
  promptKey: string;
  headline: string;
  subtext: string;
  target: SharePayloadInput;
}

/**
 * Non-intrusive milestone prompt offering Share Now, Share Later (24h snooze), or Never Share.
 */
export function SharePromptBanner({
  promptKey,
  headline,
  subtext,
  target,
}: SharePromptBannerProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const settings: SharePromptSettings = useSyncExternalStore(
    subscribeShareStore,
    readSharePromptSettings,
    () => DEFAULT_SHARE_PROMPT_SETTINGS
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const visible = mounted && shouldShowSharePrompt(settings, promptKey);

  return (
    <>
      {feedback && (
        <TimedFeedbackBanner
          variant="info"
          message={feedback}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {visible && (
        <aside
          aria-label="Share your study milestone"
          className="rounded-xl border border-[var(--primary)]/25 bg-[var(--surface-muted)]/85 p-4 text-xs animate-step-in"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <p className="font-bold text-[var(--primary)]">{headline}</p>
              <p className="text-[var(--text-muted)]">{subtext}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  markSharePromptCompleted(promptKey);
                  setDialogOpen(true);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-3.5 py-1.5 font-semibold text-white hover:opacity-95 btn-tactile"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Share Now</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  snoozeSharePrompt(promptKey, 24);
                  setFeedback("Okay, we will remind you at a later milestone.");
                }}
                className="inline-flex min-h-[38px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 font-semibold text-[var(--text)] hover:border-[var(--primary)]"
              >
                Share Later
              </button>
              <button
                type="button"
                onClick={() => {
                  disableSharePromptNever();
                  setFeedback("Share prompts turned off. You can re-enable them in Settings anytime.");
                }}
                className="inline-flex min-h-[38px] items-center rounded-md px-2.5 py-1.5 font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:underline"
              >
                Never Share
              </button>
            </div>
          </div>
        </aside>
      )}

      <ShareProgressDialog open={dialogOpen} onClose={() => setDialogOpen(false)} target={target} />
    </>
  );
}
