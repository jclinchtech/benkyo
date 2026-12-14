"use client";

let activeAudioEl: HTMLAudioElement | null = null;
let activeAbortController: AbortController | null = null;
let playbackToken = 0;

const MAX_CLIENT_AUDIO_CACHE = 60;
const clientBlobUrlCache = new Map<string, string>();

function ensureAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!activeAudioEl) {
    activeAudioEl = new Audio();
    activeAudioEl.preload = "auto";
  }
  return activeAudioEl;
}

function getClientCachedUrl(key: string): string | null {
  const hit = clientBlobUrlCache.get(key);
  if (!hit) return null;
  clientBlobUrlCache.delete(key);
  clientBlobUrlCache.set(key, hit);
  return hit;
}

function setClientCachedUrl(key: string, objectUrl: string) {
  if (clientBlobUrlCache.has(key)) {
    clientBlobUrlCache.delete(key);
  } else if (clientBlobUrlCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldestKey = clientBlobUrlCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = clientBlobUrlCache.get(oldestKey);
      clientBlobUrlCache.delete(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
    }
  }
  clientBlobUrlCache.set(key, objectUrl);
}

/** Abort any in-flight TTS fetch and stop active playback cleanly without firing error fallbacks. */
export function stopJapaneseAudio() {
  playbackToken += 1;
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  if (activeAudioEl) {
    activeAudioEl.onended = null;
    activeAudioEl.onerror = null;
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(text: string, rate: number): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ja-JP";
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find((v) => v.lang.toLowerCase().startsWith("ja"));
    if (jaVoice) {
      utterance.voice = jaVoice;
    }
    window.speechSynthesis.speak(utterance);
    return Boolean(jaVoice) || voices.length > 0;
  } catch {
    return false;
  }
}

/**
 * Play spoken Japanese cleanly on desktop and mobile browsers:
 * aborts prior loads/playback deterministically (never overlapping two voices),
 * caches synthesized WAV blobs client-side for instant replay,
 * and falls back to browser speechSynthesis only on genuine network/TTS failure.
 */
export async function playJapaneseAudio(
  text: string,
  options?: {
    rate?: number;
    speaker?: "A" | "B";
    dayNumber?: number;
    onStateChange?: (state: "loading" | "playing" | "idle") => void;
    onEnded?: () => void;
    onError?: (reason: string) => void;
  }
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText || typeof window === "undefined") return;

  stopJapaneseAudio();
  const currentToken = playbackToken;
  const controller = new AbortController();
  activeAbortController = controller;

  const rate = options?.rate ?? 0.9;
  const speaker = options?.speaker ?? "A";
  const cacheKey = `${options?.dayNumber ?? 1}:${speaker}:${cleanText}`;

  const params = new URLSearchParams({
    text: cleanText,
    speaker,
  });
  if (options?.dayNumber) {
    params.set("day", String(options.dayNumber));
  }

  let objectUrl = getClientCachedUrl(cacheKey);
  if (!objectUrl) {
    options?.onStateChange?.("loading");
    try {
      const response = await fetch(`/api/audio/tts?${params.toString()}`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || currentToken !== playbackToken) {
        return;
      }
      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as {
          quotaPaused?: boolean;
          error?: string;
        };
        const reason = errBody.quotaPaused
          ? errBody.error ?? "AI voice synthesis is temporarily paused."
          : `TTS HTTP ${response.status}`;
        const err = new Error(reason) as Error & { userMessage?: string };
        if (errBody.quotaPaused && errBody.error) {
          err.userMessage = errBody.error;
        }
        throw err;
      }
      const blob = await response.blob();
      if (controller.signal.aborted || currentToken !== playbackToken) {
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setClientCachedUrl(cacheKey, objectUrl);
    } catch (err) {
      if (
        controller.signal.aborted ||
        currentToken !== playbackToken ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      const spoke = speakWithBrowserFallback(cleanText, rate);
      options?.onStateChange?.("idle");
      const customMessage =
        err instanceof Error && "userMessage" in err
          ? (err as Error & { userMessage?: string }).userMessage
          : undefined;
      if (!spoke) {
        options?.onError?.(
          customMessage ??
            "Audio playback unavailable right now. Check connection or device volume."
        );
      }
      return;
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  }

  if (currentToken !== playbackToken || !objectUrl) {
    return;
  }

  const audio = ensureAudioElement();
  if (!audio) {
    options?.onStateChange?.("idle");
    if (!speakWithBrowserFallback(cleanText, rate)) {
      options?.onError?.("Audio playback is unavailable in this browser.");
    }
    return;
  }

  audio.onended = () => {
    if (currentToken === playbackToken) {
      options?.onStateChange?.("idle");
      options?.onEnded?.();
    }
  };
  audio.onerror = () => {
    if (currentToken !== playbackToken) return;
    options?.onStateChange?.("idle");
    const spoke = speakWithBrowserFallback(cleanText, rate);
    if (!spoke) {
      options?.onError?.("Unable to play audio clip in this browser.");
    }
  };

  audio.src = objectUrl;
  audio.playbackRate = rate;
  options?.onStateChange?.("playing");

  try {
    await audio.play();
    if (currentToken === playbackToken) {
      audio.playbackRate = rate;
    }
  } catch (err) {
    if (
      currentToken !== playbackToken ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      return;
    }
    options?.onStateChange?.("idle");
    const spoke = speakWithBrowserFallback(cleanText, rate);
    if (!spoke) {
      options?.onError?.("Tap Play again to enable audio output on your device.");
    }
  }
}
