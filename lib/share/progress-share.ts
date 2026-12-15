import { z } from "zod";

export const SHARE_PROMPT_STORAGE_KEY = "benkyo:share-prompt-v1";
export const SHARE_PROMPT_CHANGED_EVENT = "benkyo-share-prompt-changed";
export const SHARE_URL = "https://benkyo.jclinchtech.com";

export const sharePromptSettingsSchema = z.object({
  preference: z.enum(["ask", "never"]).default("ask"),
  snoozedUntil: z.string().datetime().nullable().default(null),
  lastPromptedKey: z.string().max(120).nullable().default(null),
});

export type SharePromptSettings = z.infer<typeof sharePromptSettingsSchema>;

export const DEFAULT_SHARE_PROMPT_SETTINGS: SharePromptSettings = {
  preference: "ask",
  snoozedUntil: null,
  lastPromptedKey: null,
};

let cachedShareRaw: string | null = null;
let cachedShareParsed: SharePromptSettings = DEFAULT_SHARE_PROMPT_SETTINGS;

export function readSharePromptSettings(): SharePromptSettings {
  if (typeof window === "undefined") return DEFAULT_SHARE_PROMPT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SHARE_PROMPT_STORAGE_KEY);
    if (!raw) {
      cachedShareRaw = null;
      cachedShareParsed = DEFAULT_SHARE_PROMPT_SETTINGS;
      return DEFAULT_SHARE_PROMPT_SETTINGS;
    }
    if (raw === cachedShareRaw) return cachedShareParsed;
    const parsed = sharePromptSettingsSchema.safeParse(JSON.parse(raw));
    cachedShareRaw = raw;
    cachedShareParsed = parsed.success ? parsed.data : DEFAULT_SHARE_PROMPT_SETTINGS;
    return cachedShareParsed;
  } catch {
    return DEFAULT_SHARE_PROMPT_SETTINGS;
  }
}

export function writeSharePromptSettings(
  patch: Partial<SharePromptSettings>
): SharePromptSettings {
  const current = readSharePromptSettings();
  const merged = sharePromptSettingsSchema.parse({ ...current, ...patch });
  if (typeof window !== "undefined") {
    try {
      const serialized = JSON.stringify(merged);
      window.localStorage.setItem(SHARE_PROMPT_STORAGE_KEY, serialized);
      cachedShareRaw = serialized;
      cachedShareParsed = merged;
      window.dispatchEvent(new CustomEvent(SHARE_PROMPT_CHANGED_EVENT, { detail: merged }));
    } catch {
      // Ignore storage quota errors
    }
  }
  return merged;
}

export function shouldShowSharePrompt(
  settings: SharePromptSettings,
  promptKey: string,
  now: Date = new Date()
): boolean {
  if (settings.preference === "never") return false;
  if (settings.lastPromptedKey === promptKey) return false;
  if (settings.snoozedUntil) {
    const snoozeExpiry = new Date(settings.snoozedUntil);
    if (!Number.isNaN(snoozeExpiry.getTime()) && snoozeExpiry.getTime() > now.getTime()) {
      return false;
    }
  }
  return true;
}

export function snoozeSharePrompt(
  promptKey: string,
  hours = 24,
  now: Date = new Date()
): SharePromptSettings {
  const until = new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString();
  return writeSharePromptSettings({
    preference: "ask",
    snoozedUntil: until,
    lastPromptedKey: promptKey,
  });
}

export function markSharePromptCompleted(promptKey: string): SharePromptSettings {
  return writeSharePromptSettings({
    lastPromptedKey: promptKey,
    snoozedUntil: null,
  });
}

export function disableSharePromptNever(): SharePromptSettings {
  return writeSharePromptSettings({
    preference: "never",
    snoozedUntil: null,
  });
}

export function resetSharePromptPreference(): SharePromptSettings {
  return writeSharePromptSettings({
    preference: "ask",
    snoozedUntil: null,
    lastPromptedKey: null,
  });
}

export function buildProgressShareText(input: {
  completedCount: number;
  currentDay: number;
  lessonTitle?: string;
  reviewCardCount?: number;
}): { title: string; text: string; url: string } {
  const daysPart =
    input.completedCount > 0
      ? `I have completed ${input.completedCount} of 60 beginner Japanese days on BENKYO Shimatsu`
      : `I am studying Day ${input.currentDay} of beginner Japanese on BENKYO Shimatsu`;
  const topicPart = input.lessonTitle ? ` (up next: Day ${input.currentDay} - ${input.lessonTitle})` : "";
  const cardsPart =
    typeof input.reviewCardCount === "number" && input.reviewCardCount > 0
      ? ` with ${input.reviewCardCount} active Smart Memory cards`
      : "";

  return {
    title: "My Japanese progress on BENKYO Shimatsu",
    text: `${daysPart}${topicPart}${cardsPart}. Try Days 1 & 2 free with audio, Kana Lab, and Guren AI: ${SHARE_URL}`,
    url: SHARE_URL,
  };
}

export function buildReviewCardShareText(input: {
  frontJapanese: string;
  frontKana?: string | null;
  frontRomaji?: string | null;
  backEnglish: string;
}): { title: string; text: string; url: string } {
  const reading = input.frontRomaji ? ` (${input.frontRomaji})` : input.frontKana ? ` (${input.frontKana})` : "";
  return {
    title: `Japanese phrase learned: ${input.frontJapanese}`,
    text: `Learning Japanese on BENKYO Shimatsu: "${input.frontJapanese}"${reading} means "${input.backEnglish}". Practice daily with Guren AI & Kana Lab: ${SHARE_URL}`,
    url: SHARE_URL,
  };
}

export type SocialPlatformId =
  | "tiktok"
  | "instagram"
  | "whatsapp"
  | "x"
  | "facebook"
  | "linkedin"
  | "telegram";

export interface SocialPlatformTarget {
  id: SocialPlatformId;
  label: string;
  url: string;
  captionAutoCopied: boolean;
}

/**
 * Build share links across major social platforms paired with caption text + card PNG download.
 */
export function buildSocialShareTargets(shareData: {
  title: string;
  text: string;
  url: string;
}): SocialPlatformTarget[] {
  const encodedText = encodeURIComponent(shareData.text);
  const encodedUrl = encodeURIComponent(shareData.url);

  return [
    {
      id: "tiktok",
      label: "TikTok",
      url: "https://www.tiktok.com/upload",
      captionAutoCopied: true,
    },
    {
      id: "instagram",
      label: "Instagram",
      url: "https://www.instagram.com/",
      captionAutoCopied: true,
    },
    {
      id: "whatsapp",
      label: "WhatsApp",
      url: `https://wa.me/?text=${encodedText}`,
      captionAutoCopied: true,
    },
    {
      id: "x",
      label: "X",
      url: `https://twitter.com/intent/tweet?text=${encodedText}`,
      captionAutoCopied: true,
    },
    {
      id: "facebook",
      label: "Facebook",
      url: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
      captionAutoCopied: true,
    },
    {
      id: "linkedin",
      label: "LinkedIn",
      url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      captionAutoCopied: true,
    },
    {
      id: "telegram",
      label: "Telegram",
      url: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      captionAutoCopied: true,
    },
  ];
}
