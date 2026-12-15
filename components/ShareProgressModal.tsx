"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Download, Image as ImageIcon, Share2, X } from "lucide-react";
import { TimedFeedbackBanner } from "@/components/TimedFeedbackBanner";
import { BenkyoLogoMark } from "@/components/WashiIllustrations";
import {
  buildProgressShareText,
  buildReviewCardShareText,
  buildSocialShareTargets,
  DEFAULT_SHARE_PROMPT_SETTINGS,
  disableSharePromptNever,
  markSharePromptCompleted,
  readSharePromptSettings,
  SHARE_PROMPT_CHANGED_EVENT,
  shouldShowSharePrompt,
  snoozeSharePrompt,
  type SharePromptSettings,
  type SocialPlatformTarget,
} from "@/lib/share/progress-share";
import {
  renderShareCardPng,
  triggerImageDownload,
  type GeneratedShareCardImage,
} from "@/lib/share/share-card-image";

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

function SocialPlatformIcon({ id }: { id: SocialPlatformTarget["id"] }) {
  switch (id) {
    case "tiktok":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      );
    case "instagram":
      return (
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="20" height="20" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a10 10 0 0 0-8.61 15.08L2 22l5.05-1.33A10 10 0 1 0 12.04 2zm5.82 14.11c-.25.7-1.42 1.34-1.97 1.42-.52.08-1.18.11-1.9-.12-.44-.14-1.01-.33-1.74-.64-3.06-1.32-5.06-4.4-5.21-4.6-.15-.21-1.24-1.65-1.24-3.15s.78-2.24 1.06-2.54c.28-.3.61-.38.81-.38h.58c.19 0 .44-.07.69.53.25.6.86 2.1.94 2.25.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.45.54-.15.15-.31.31-.13.61.18.3.79 1.3 1.7 2.1 1.17 1.04 2.15 1.36 2.45 1.51.3.15.48.13.65-.08.18-.2.75-.88.95-1.18.2-.3.4-.25.68-.15.28.1 1.77.84 2.07.99.3.15.5.23.58.35.08.13.08.73-.17 1.43z" />
        </svg>
      );
    case "x":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case "facebook":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.5-1.46h1.6V4.94c-.28-.04-1.23-.12-2.34-.12-2.32 0-3.9 1.41-3.9 4v2.18H7.8v3h2.56v8z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M6.94 5a2 2 0 1 1-4-.01 2 2 0 0 1 4 .01zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
        </svg>
      );
    case "telegram":
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor" aria-hidden="true">
          <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
        </svg>
      );
  }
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
  const [cardImage, setCardImage] = useState<GeneratedShareCardImage | null>(null);

  const targetKey = JSON.stringify(target);
  const shareData = useMemo(() => buildSharePayload(target), [target]);
  const socialTargets = useMemo(() => buildSocialShareTargets(shareData), [shareData]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    renderShareCardPng(target)
      .then((rendered) => {
        if (active) setCardImage(rendered);
      })
      .catch(() => {
        if (active) setCardImage(null);
      });
    return () => {
      active = false;
    };
  }, [open, target, targetKey]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  async function ensureRenderedCard(): Promise<GeneratedShareCardImage | null> {
    if (cardImage) return cardImage;
    try {
      const rendered = await renderShareCardPng(target);
      setCardImage(rendered);
      return rendered;
    } catch {
      return null;
    }
  }

  async function copyCaptionQuietly(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(shareData.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      return true;
    } catch {
      return false;
    }
  }

  async function handleCopyCaption() {
    setErrorMsg(null);
    const ok = await copyCaptionQuietly();
    if (ok) {
      setStatusMsg("Caption copied to clipboard.");
    } else {
      setErrorMsg("Clipboard access blocked by browser. Copy the caption text manually below.");
    }
  }

  async function handleSaveImage() {
    setErrorMsg(null);
    const rendered = await ensureRenderedCard();
    if (!rendered) {
      setErrorMsg("Unable to generate share image on this browser.");
      return;
    }
    triggerImageDownload(rendered.dataUrl, rendered.fileName);
    setStatusMsg(`Saved card image (${rendered.fileName}).`);
  }

  async function handleNativeShare() {
    setErrorMsg(null);
    const rendered = await ensureRenderedCard();

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        if (
          rendered &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [rendered.file] })
        ) {
          await navigator.share({
            files: [rendered.file],
            title: shareData.title,
            text: shareData.text,
          });
          setStatusMsg("Image card and caption shared successfully.");
          return;
        }

        await navigator.share({
          title: shareData.title,
          text: shareData.text,
          url: shareData.url,
        });
        if (rendered) {
          triggerImageDownload(rendered.dataUrl, rendered.fileName);
        }
        setStatusMsg("Shared text and saved your PNG card image.");
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    if (rendered) {
      triggerImageDownload(rendered.dataUrl, rendered.fileName);
    }
    const copiedOk = await copyCaptionQuietly();
    setStatusMsg(
      copiedOk
        ? "Card image saved and caption copied. Pick a social app below to post!"
        : "Card image saved. Copy the caption below and pick a social app!"
    );
  }

  async function handleSocialPlatformShare(platform: SocialPlatformTarget) {
    setErrorMsg(null);
    const rendered = await ensureRenderedCard();

    if (
      (platform.id === "tiktok" || platform.id === "instagram") &&
      rendered &&
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [rendered.file] })
    ) {
      try {
        await navigator.share({
          files: [rendered.file],
          title: shareData.title,
          text: shareData.text,
        });
        setStatusMsg(`Shared card image and caption to ${platform.label}.`);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }

    if (rendered) {
      triggerImageDownload(rendered.dataUrl, rendered.fileName);
    }
    const copiedOk = await copyCaptionQuietly();
    setStatusMsg(
      copiedOk
        ? `Saved card PNG and copied caption for ${platform.label}. Upload the image and paste your caption.`
        : `Saved card PNG for ${platform.label}. Copy the caption below and upload the image.`
    );
    window.open(platform.url, "_blank", "noopener,noreferrer");
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl animate-step-in">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] bg-[#141E25] px-5 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-2.5">
            <BenkyoLogoMark className="h-8 w-8" />
            <div>
              <h2 id="share-dialog-title" className="font-serif text-base font-bold">
                {target.kind === "progress" ? "Share Study Progress" : "Share Japanese Card"}
              </h2>
              <p className="text-[11px] text-[#D6CBBF]">PNG card + social caption</p>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Generated PNG Share Card Preview */}
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] p-3 text-center">
            {cardImage ? (
              <Image
                src={cardImage.dataUrl}
                width={1080}
                height={1080}
                unoptimized
                alt={
                  target.kind === "progress"
                    ? `BENKYO progress card showing ${target.completedCount} of 60 days complete`
                    : `BENKYO Japanese review card for ${target.frontJapanese}`
                }
                className="mx-auto aspect-square w-full max-w-[260px] rounded-xl border border-[var(--border)] shadow-sm"
              />
            ) : (
              <div className="mx-auto flex aspect-square w-full max-w-[260px] flex-col items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <ImageIcon className="h-6 w-6 text-[var(--primary)]" aria-hidden="true" />
                <p className="text-xs text-[var(--text-muted)]">Rendering PNG share card...</p>
              </div>
            )}
          </div>

          {/* Caption Text Paired With Image */}
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--primary)]">
              Post Caption
            </p>
            <p className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs leading-relaxed text-[var(--text)] select-all">
              {shareData.text}
            </p>
          </div>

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

          {/* Primary Native Share + Image/Caption Controls */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-95 btn-tactile"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share Image + Caption</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveImage()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Image</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyCaption()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
              )}
              <span>{copied ? "Copied" : "Copy Caption"}</span>
            </button>
          </div>

          {/* All Social Media Platforms (Auto-Saves PNG + Copies Caption) */}
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Post Image &amp; Caption To
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {socialTargets.map((platform) => (
                <button
                  key={platform.id}
                  type="button"
                  onClick={() => void handleSocialPlatformShare(platform)}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] hover:bg-[var(--surface-muted)] btn-tactile"
                >
                  <SocialPlatformIcon id={platform.id} />
                  <span>{platform.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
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
