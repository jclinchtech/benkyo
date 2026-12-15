"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Keyboard,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Repeat,
  Square,
  Timer,
  Volume2,
} from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import {
  ShareProgressButton,
  SharePromptBanner,
} from "@/components/ShareProgressModal";
import { StrokeCanvas } from "@/components/StrokeCanvas";
import { TimedFeedbackBanner } from "@/components/TimedFeedbackBanner";
import type { FullLessonView, LessonQaThreadView } from "@/db/queries";
import { buildPhonemeCoachChips } from "@/lib/ai/guren-coach";
import { playJapaneseAudio, stopJapaneseAudio } from "@/lib/audio/play-japanese";
import {
  getResumeStep,
  isStepUnlocked,
  normalizeSequentialProgress,
  type LessonStepId,
} from "@/lib/curriculum/lesson-steps";
import { romajiToHiragana } from "@/lib/ime";
import { readGuestProgress, saveGuestProgress } from "@/lib/guest-progress";
import {
  markLessonCompletedToday,
  updateReminderTargetDay,
} from "@/lib/notifications/lesson-reminder";

function currentTimeMs(): number {
  return Date.now();
}

interface GradeFeedbackState {
  loading: boolean;
  correct?: boolean;
  explanation?: string;
  error?: string;
}

interface RoleplayMessage {
  id: string;
  role: "assistant" | "user";
  japaneseText: string;
  kanaText?: string;
  romajiText?: string;
  hintEn?: string;
  correctionNote?: string;
  rubric?: {
    relevance: number;
    vocabulary: number;
    grammar: number;
    continuity: number;
  };
}

interface LessonStageProgress {
  voiceCompleted: boolean;
  textCompleted: boolean;
  qaCompleted: boolean;
  exitCheckPassed: boolean;
}

interface LessonPlayerClientProps {
  lesson: FullLessonView;
  totalDays?: number;
  initialProgress?: LessonStageProgress;
  initialQaThreads?: LessonQaThreadView[];
  defaultRomajiVisible?: boolean;
  isSignedIn?: boolean;
  launchPromoActive?: boolean;
}

/**
 * Interactive Multimodal Lesson Player powered by Neon PostgreSQL curriculum data,
 * server-isolated exercise grading, interactive stroke canvas, persisted stage progress,
 * Phase 1 Day-bounded AI Roleplay Tutor, and lesson-anchored Q&A discussions.
 */
export function LessonPlayerClient({
  lesson,
  totalDays = 60,
  initialProgress = {
    voiceCompleted: false,
    textCompleted: false,
    qaCompleted: false,
    exitCheckPassed: false,
  },
  initialQaThreads = [],
  defaultRomajiVisible,
  isSignedIn = false,
  launchPromoActive = false,
}: LessonPlayerClientProps) {
  const normalizedInitialProgress = normalizeSequentialProgress(initialProgress);
  const [activeStep, setActiveStep] = useState<LessonStepId>(() =>
    getResumeStep(normalizedInitialProgress)
  );
  const [stepLockMessage, setStepLockMessage] = useState<string | null>(null);
  const [dangerShakeTarget, setDangerShakeTarget] = useState<
    "next-day" | "step-text" | "step-qa" | null
  >(null);
  const shakeTimerRef = useRef<number | null>(null);
  const [mcqPassed, setMcqPassed] = useState<boolean>(normalizedInitialProgress.qaCompleted);
  const [roleplayCompleted, setRoleplayCompleted] = useState<boolean>(
    normalizedInitialProgress.qaCompleted
  );
  const mcqPassedRef = useRef<boolean>(normalizedInitialProgress.qaCompleted);
  const roleplayCompletedRef = useRef<boolean>(normalizedInitialProgress.qaCompleted);
  const progressRef = useRef<LessonStageProgress>(normalizedInitialProgress);
  const [showKanaHint, setShowKanaHint] = useState(true);
  const [showRomaji, setShowRomaji] = useState(
    defaultRomajiVisible ?? lesson.dayNumber <= 10
  );
  const [qaThreads, setQaThreads] = useState<LessonQaThreadView[]>(initialQaThreads);
  const [qaTitle, setQaTitle] = useState("");
  const [qaBody, setQaBody] = useState("");
  const [qaSubmitting, setQaSubmitting] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<0.75 | 0.88 | 1>(0.88);
  const [micMode, setMicMode] = useState<"idle" | "recording" | "fallback">("idle");
  const [abLoopActive, setAbLoopActive] = useState(false);
  const [shadowTimerSec, setShadowTimerSec] = useState<number | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [voiceFeedback, setVoiceFeedback] = useState<{
    loading: boolean;
    summary?: string;
    rubric?: Record<string, number>;
    guestZeroRetention?: boolean;
    error?: string;
  } | null>(null);
  const [guestVoiceRemaining, setGuestVoiceRemaining] = useState<number | null>(null);
  const [guestPromptDismissed, setGuestPromptDismissed] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordStartMsRef = useRef<number>(0);
  const [selectedCharIndex, setSelectedCharIndex] = useState(0);
  const [imeInput, setImeInput] = useState("");
  const [selectedChoices, setSelectedChoices] = useState<Record<string, string>>({});
  const [gradeResults, setGradeResults] = useState<Record<string, GradeFeedbackState>>({});
  const [gurenExplanations, setGurenExplanations] = useState<
    Record<string, { loading: boolean; text?: string; error?: string }>
  >({});
  const [progress, setProgress] = useState<LessonStageProgress>(normalizedInitialProgress);
  const [progressNotice, setProgressNotice] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [activeAudioKey, setActiveAudioKey] = useState<string | null>(null);
  const [audioPlaybackState, setAudioPlaybackState] = useState<"idle" | "loading" | "playing">("idle");
  const [fallbackTranscript, setFallbackTranscript] = useState("");

  // Restore a guest's preview after a reload without storing recordings or answers,
  // and record anonymous guest preview / post-preview conversion milestones cleanly.
  useEffect(() => {
    if (!isSignedIn) {
      let active = true;
      const stored = readGuestProgress(lesson.dayNumber);
      if (stored) {
        queueMicrotask(() => {
          if (!active) return;
          progressRef.current = stored;
          setProgress(stored);
          setActiveStep(getResumeStep(stored));
          if (stored.qaCompleted) {
            mcqPassedRef.current = true;
            roleplayCompletedRef.current = true;
            setMcqPassed(true);
            setRoleplayCompleted(true);
          }
        });
      }
      if (lesson.dayNumber <= 2) {
        void fetch("/api/funnel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventType: "guest_lesson_started",
            dayNumber: lesson.dayNumber,
          }),
        }).catch(() => null);
      }
      return () => { active = false; };
    }

    void fetch("/api/funnel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "post_preview_learning_started",
        dayNumber: lesson.dayNumber,
      }),
    }).catch(() => null);
    return undefined;
  }, [isSignedIn, lesson.dayNumber]);

  // Revoke any object URL generated for signed-in audio self-preview when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (recordedAudioUrl) {
        URL.revokeObjectURL(recordedAudioUrl);
      }
    };
  }, [recordedAudioUrl]);

  // Keep daily browser reminder target day and same-day completion state synchronized.
  useEffect(() => {
    if (progress.exitCheckPassed) {
      markLessonCompletedToday(lesson.dayNumber);
    } else {
      updateReminderTargetDay(lesson.dayNumber, lesson.title);
    }
  }, [lesson.dayNumber, lesson.title, progress.exitCheckPassed]);

  // Phase 1 Bounded AI Roleplay State
  const [roleplaySessionId, setRoleplaySessionId] = useState<string | null>(null);
  const [roleplayMessages, setRoleplayMessages] = useState<RoleplayMessage[]>([
    {
      id: "starter",
      role: "assistant",
      japaneseText: lesson.roleplay.starterJa,
      kanaText: lesson.roleplay.starterKana,
      hintEn: lesson.roleplay.starterEn,
    },
  ]);
  const [roleplayInput, setRoleplayInput] = useState("");
  const [roleplayLoading, setRoleplayLoading] = useState(false);
  const [roleplayError, setRoleplayError] = useState<string | null>(null);
  const [aiQuotaPause, setAiQuotaPause] = useState<{
    message: string;
    alternatives: string[];
  } | null>(null);
  const [guestTurnsRemaining, setGuestTurnsRemaining] = useState<number | null>(null);
  const [guestLimitReached, setGuestLimitReached] = useState(false);

  const convertedKana = romajiToHiragana(imeInput);
  const mcqExercises = lesson.exercises.filter((e) => e.choices && e.choices.length > 0);
  const imeExercises = lesson.exercises.filter((e) => !e.choices || e.choices.length === 0);
  const activeScriptChar = lesson.scriptFocus.characters[selectedCharIndex] ?? null;

  /** Play Japanese text via live Gemini TTS WAV with deterministic cancellation & loading feedback. */
  function speakPreview(text: string, speaker: "A" | "B" = "A", key = "core") {
    setAudioNotice(null);
    setActiveAudioKey(key);
    void playJapaneseAudio(text, {
      rate: playbackRate,
      speaker,
      dayNumber: lesson.dayNumber,
      onStateChange: (state) => {
        setAudioPlaybackState(state);
        if (state === "idle") {
          setActiveAudioKey((prev) => (prev === key ? null : prev));
        }
      },
      onError: (msg) => {
        setAudioPlaybackState("idle");
        setActiveAudioKey(null);
        setAudioNotice(msg);
      },
    });
  }

  useEffect(() => {
    if (!abLoopActive || lesson.dialogue.length === 0) {
      return;
    }
    let idx = 0;
    const playCurrentTurn = () => {
      const line = lesson.dialogue[idx % lesson.dialogue.length];
      if (!line) return;
      void playJapaneseAudio(line.japaneseText, {
        rate: playbackRate,
        speaker: line.speaker,
        dayNumber: lesson.dayNumber,
        onError: (msg) => setAudioNotice(msg),
      });
      setShadowTimerSec(3);
      idx += 1;
    };

    playCurrentTurn();
    const loopTimer = window.setInterval(playCurrentTurn, 4500);
    const countdownTimer = window.setInterval(() => {
      setShadowTimerSec((prev) => (prev !== null && prev > 1 ? prev - 1 : null));
    }, 1000);

    return () => {
      window.clearInterval(loopTimer);
      window.clearInterval(countdownTimer);
      stopJapaneseAudio();
      setShadowTimerSec(null);
    };
  }, [abLoopActive, lesson.dayNumber, lesson.dialogue, playbackRate]);

  async function toggleMicRecording() {
    if (micMode === "recording") {
      mediaRecorderRef.current?.stop();
      setMicMode("idle");
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMicMode("fallback");
      setVoiceFeedback({
        loading: false,
        error:
          "Microphone recording requires HTTPS (or localhost) on mobile browsers. Complete the typed Speaking Check below to finish Step 1.",
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      recordStartMsRef.current = currentTimeMs();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const durationSeconds = Math.max(0.5, (currentTimeMs() - recordStartMsRef.current) / 1000);

        if (!isSignedIn) {
          setRecordedAudioUrl(null);
          setVoiceFeedback({ loading: true });
          try {
            const audioBase64 = await new Promise<string | null>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const res = typeof reader.result === "string" ? reader.result : "";
                const idx = res.indexOf(",");
                resolve(idx >= 0 ? res.slice(idx + 1) : null);
              };
              reader.onerror = () => resolve(null);
              reader.readAsDataURL(blob);
            });

            const assessRes = await fetch("/api/voice/assess", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                dayNumber: lesson.dayNumber,
                promptKey: `day-${lesson.dayNumber}-core`,
                referenceText: lesson.corePattern.japanese,
                audioBase64:
                  audioBase64 && audioBase64.length <= 2_300_000 ? audioBase64 : undefined,
                audioMimeType: mimeType === "audio/mp4" ? "audio/mp4" : "audio/webm",
                selfReviewed: true,
              }),
            });

            const assessData = (await assessRes.json()) as {
              guestAudioRetained?: boolean;
              guestVoiceRemaining?: number;
              guestLimitReached?: boolean;
              assessment?: {
                summary: string;
                rubric: Record<string, number>;
              };
              error?: string;
            };

            if (!assessRes.ok || !assessData.assessment) {
              setVoiceFeedback({
                loading: false,
                error:
                  assessData.error ??
                  "Guest pronunciation preview allowance reached. Create a free account to continue.",
              });
              return;
            }

            if (typeof assessData.guestVoiceRemaining === "number") {
              setGuestVoiceRemaining(assessData.guestVoiceRemaining);
            }
            setVoiceFeedback({
              loading: false,
              summary: assessData.assessment.summary,
              rubric: assessData.assessment.rubric,
              guestZeroRetention: true,
            });
            await persistProgressPatch({ voiceCompleted: true });
          } catch {
            setVoiceFeedback({
              loading: false,
              error: "Unable to analyze audio right now. Text fallback remains active.",
            });
          }
          return;
        }

        const objectUrl = URL.createObjectURL(blob);
        setRecordedAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return objectUrl;
        });

        setVoiceFeedback({ loading: true });
        try {
          const uploadRes = await fetch("/api/voice/upload-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              dayNumber: lesson.dayNumber,
              contentType: mimeType === "audio/mp4" ? "audio/mp4" : "audio/webm",
              sizeBytes: Math.max(1, blob.size),
              durationSeconds: Math.min(30, durationSeconds),
            }),
          });

          let objectKey: string | undefined;
          let attemptId: string | undefined;

          if (uploadRes.ok) {
            const up = (await uploadRes.json()) as {
              attemptId: string;
              objectKey: string;
              uploadUrl: string;
            };
            const putRes = await fetch(up.uploadUrl, {
              method: "PUT",
              headers: { "Content-Type": mimeType },
              body: blob,
            });
            if (putRes.ok) {
              objectKey = up.objectKey;
              attemptId = up.attemptId;
            }
          }

          const assessRes = await fetch("/api/voice/assess", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              dayNumber: lesson.dayNumber,
              attemptId,
              promptKey: `day-${lesson.dayNumber}-core`,
              referenceText: lesson.corePattern.japanese,
              objectKey,
              selfReviewed: true,
            }),
          });
          const assessData = (await assessRes.json()) as {
            assessment?: {
              summary: string;
              rubric: Record<string, number>;
            };
            error?: string;
          };
          if (!assessRes.ok || !assessData.assessment) {
            setVoiceFeedback({
              loading: false,
              error: assessData.error ?? "Unable to assess recording.",
            });
            return;
          }
          setVoiceFeedback({
            loading: false,
            summary: assessData.assessment.summary,
            rubric: assessData.assessment.rubric,
          });
          await persistProgressPatch({ voiceCompleted: true });
        } catch {
          setVoiceFeedback({
            loading: false,
            error: "Network error during voice assessment.",
          });
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setMicMode("recording");
    } catch {
      setMicMode("fallback");
      setVoiceFeedback({
        loading: false,
        error:
          "Microphone permission was denied or unavailable on this device. Use the typed Speaking Check below to finish Step 1.",
      });
    }
  }

  /** Complete Step 1 without a microphone by verifying learner typed the practiced phrase. */
  async function submitTypedSpeakingCheck(event: React.FormEvent) {
    event.preventDefault();
    const cleaned = fallbackTranscript.trim().toLowerCase().replace(/[\s。.!?,]/g, "");
    if (cleaned.length < 2) {
      setVoiceFeedback({
        loading: false,
        error: `Type the target phrase (${lesson.corePattern.romaji}) after reading aloud to complete Step 1.`,
      });
      return;
    }
    setVoiceFeedback({
      loading: false,
      summary: "Typed speaking check confirmed cleanly (no microphone used). Step 1 is now complete.",
    });
    await persistProgressPatch({ voiceCompleted: true });
  }

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  /** Trigger a re-triggerable 60fps danger shake and accessible status message. */
  function triggerDangerFeedback(
    target: "next-day" | "step-text" | "step-qa",
    message: string
  ) {
    setStepLockMessage(message);
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    setDangerShakeTarget(null);
    window.requestAnimationFrame(() => {
      setDangerShakeTarget(target);
      shakeTimerRef.current = window.setTimeout(() => {
        setDangerShakeTarget(null);
        shakeTimerRef.current = null;
      }, 650);
    });
  }

  /** Move between sequential learning steps while keeping uncompleted later steps locked. */
  function selectStep(targetStep: LessonStepId) {
    if (!isStepUnlocked(targetStep, progress)) {
      triggerDangerFeedback(
        targetStep === "text" ? "step-text" : "step-qa",
        targetStep === "text"
          ? "Complete Step 1 (Listen) first to unlock Step 2 (Read & write)."
          : "Complete Steps 1 and 2 (Listen and Read & write) first to unlock Step 3 (Practice)."
      );
      return;
    }
    setStepLockMessage(null);
    setDangerShakeTarget(null);
    setActiveStep(targetStep);
  }

  /** Persist stage completion when authenticated, or update local UI state cleanly. */
  async function persistProgressPatch(patch: Partial<LessonStageProgress>) {
    const nextState = normalizeSequentialProgress(patch, progressRef.current);
    progressRef.current = nextState;
    setProgress(nextState);
    setStepLockMessage(null);

    if (!isSignedIn) {
      const saved = saveGuestProgress(lesson.dayNumber, nextState);
      setProgressNotice(saved ? "Progress saved on this device. Create an account to keep it." : "Progress is available for this visit, but this browser could not save it.");
      return;
    }

    try {
      const response = await fetch("/api/lessons/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayNumber: lesson.dayNumber,
          ...nextState,
        }),
      });
      if (response.ok) {
        setProgressNotice("Progress saved to your Neon learner record.");
      }
    } catch {
      setProgressNotice("Saved locally; unable to reach server right now.");
    }
  }

  /** Submit any exercise answer to the server-side grader without exposing answer keys. */
  async function submitExerciseAnswer(
    exerciseId: string,
    answer: string,
    stageToMark: "textCompleted" | "qaCompleted"
  ) {
    if (!answer.trim()) return;
    setGradeResults((prev) => ({
      ...prev,
      [exerciseId]: { loading: true },
    }));

    try {
      const response = await fetch("/api/exercises/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exerciseId, answer }),
      });

      const data = (await response.json()) as {
        correct?: boolean;
        explanation?: string;
        feedback?: string;
        error?: string;
      };

      if (!response.ok) {
        setGradeResults((prev) => ({
          ...prev,
          [exerciseId]: {
            loading: false,
            error: data.error ?? "Unable to check answer right now.",
          },
        }));
        return;
      }

      const isCorrect = Boolean(data.correct);
      setGradeResults((prev) => ({
        ...prev,
        [exerciseId]: {
          loading: false,
          correct: isCorrect,
          explanation: data.feedback ? `${data.feedback} ${data.explanation ?? ""}` : data.explanation,
        },
      }));

      if (isCorrect) {
        if (stageToMark === "textCompleted") {
          await persistProgressPatch({ textCompleted: true });
        } else {
          mcqPassedRef.current = true;
          setMcqPassed(true);
          if (roleplayCompletedRef.current || guestLimitReached || progressRef.current.qaCompleted) {
            await persistProgressPatch({ qaCompleted: true });
          }
        }
      }
    } catch {
      setGradeResults((prev) => ({
        ...prev,
        [exerciseId]: {
          loading: false,
          error: "Network error while checking answer. Please retry.",
        },
      }));
    }
  }

  /** Send a roleplay turn to /api/roleplay/turns (auto-creating a Neon session if signed in). */
  async function handleRoleplaySubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = roleplayInput.trim();
    if (!trimmed || roleplayLoading) return;

    setRoleplayLoading(true);
    setRoleplayError(null);

    const userMsg: RoleplayMessage = {
      id: `u-${currentTimeMs()}`,
      role: "user",
      japaneseText: romajiToHiragana(trimmed),
    };
    setRoleplayMessages((prev) => [...prev, userMsg]);
    setRoleplayInput("");

    try {
      let activeSessionId = roleplaySessionId;
      if (!activeSessionId) {
        const sessionRes = await fetch("/api/roleplay/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dayNumber: lesson.dayNumber }),
        });
        if (sessionRes.ok) {
          const sData = (await sessionRes.json()) as { sessionId?: string | null };
          activeSessionId = sData.sessionId ?? null;
          setRoleplaySessionId(activeSessionId);
        }
      }

      const turnRes = await fetch("/api/roleplay/turns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayNumber: lesson.dayNumber,
          sessionId: activeSessionId,
          learnerMessage: trimmed,
        }),
      });

      const turnData = (await turnRes.json()) as {
        remainingRequests?: number;
        guestTurnsLimit?: number;
        guestLimitReached?: boolean;
        quotaPaused?: boolean;
        alternatives?: string[];
        turn?: {
          replyJa: string;
          replyKana: string;
          replyRomaji: string;
          hintEn: string;
          correctionNote?: string;
          rubric: {
            relevance: number;
            vocabulary: number;
            grammar: number;
            continuity: number;
          };
          scenarioCompleted: boolean;
        };
        error?: string;
      };

      if (!turnRes.ok || !turnData.turn) {
        if (turnRes.status === 503 && turnData.quotaPaused) {
          setAiQuotaPause({
            message:
              turnData.error ??
              "Guren live AI conversation is temporarily paused while daily quota resets.",
            alternatives: turnData.alternatives ?? [
              "Pass the Quick Check Quiz",
              "Review Model Dialogue & Kana Stroke Lab",
              "Ask or read Lesson Q&A",
            ],
          });
          setRoleplayError(null);
          return;
        }
        if (turnRes.status === 429 || turnData.guestLimitReached) {
          setGuestLimitReached(true);
          setGuestTurnsRemaining(0);
          roleplayCompletedRef.current = true;
          setRoleplayCompleted(true);
          if (mcqPassedRef.current && !progressRef.current.qaCompleted) {
            await persistProgressPatch({ qaCompleted: true });
          }
        }
        setRoleplayError(turnData.error ?? "Guren is unavailable right now.");
        return;
      }

      if (!isSignedIn && typeof turnData.remainingRequests === "number") {
        setGuestTurnsRemaining(turnData.remainingRequests);
      }

      const aiReply = turnData.turn;
      setRoleplayMessages((prev) => [
        ...prev,
        {
          id: `a-${currentTimeMs()}`,
          role: "assistant",
          japaneseText: aiReply.replyJa,
          kanaText: aiReply.replyKana,
          romajiText: aiReply.replyRomaji,
          hintEn: aiReply.hintEn,
          correctionNote: aiReply.correctionNote,
          rubric: aiReply.rubric,
        },
      ]);
      roleplayCompletedRef.current = true;
      setRoleplayCompleted(true);
      if (mcqPassedRef.current && !progressRef.current.qaCompleted) {
        await persistProgressPatch({ qaCompleted: true });
      }
    } catch {
      setRoleplayError("Network error contacting Guren. Please retry.");
    } finally {
      setRoleplayLoading(false);
    }
  }

  return (
    <div className="lesson-workspace space-y-6">
      {/* Lesson Controls & Navigation Header */}
      <section className="lesson-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-[var(--text-muted)]">
                Day {lesson.dayNumber} · {lesson.estimatedMinutes} min
                {lesson.isCheckpoint ? " - Checkpoint" : ""}
              </p>
              {launchPromoActive && lesson.dayNumber > 6 && (
                <span className="rounded bg-[var(--success)]/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                  Launch Free Access
                </span>
              )}
            </div>
            <h1 className="mt-2 font-serif text-3xl font-semibold text-[var(--text)] sm:text-4xl">{lesson.title}</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{lesson.objectives[0]}</p>
          </div>

          <details className="lesson-settings">
            <summary>Lesson settings</summary>
            <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Small Hiragana guide above Kanji words"
              onClick={() => setShowKanaHint((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text)]"
            >
              {showKanaHint ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>Reading Guide: {showKanaHint ? "On" : "Off"}</span>
            </button>

            <button
              type="button"
              title="English-letter spelling (romaji) of Japanese sounds"
              onClick={() => setShowRomaji((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text)]"
            >
              <span>English Spelling (Romaji): {showRomaji ? "Visible" : "Hidden"}</span>
            </button>

            <div
              role="group"
              aria-label="Audio playback speed"
              className="inline-flex overflow-hidden rounded-md border border-[var(--border)]"
            >
              {([0.75, 0.88, 1] as const).map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`min-h-[40px] px-2.5 text-xs font-semibold ${
                    playbackRate === rate
                      ? "bg-[var(--primary)] text-white"
                      : "bg-[var(--surface)] text-[var(--text-muted)]"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>

            <Link
              href="/settings#notifications"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
            >
              Daily reminder settings
            </Link>
            </div>
          </details>
        </div>

        {/* Stage Progress Strip & Prev/Next Day Links */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(
              [
                { label: "Voice", done: progress.voiceCompleted },
                { label: "Text", done: progress.textCompleted },
                { label: "Q&A", done: progress.qaCompleted },
                { label: "Complete", done: progress.exitCheckPassed },
              ] as const
            ).map((stage) => (
              <span
                key={stage.label}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold ${
                  stage.done
                    ? "bg-[var(--success)]/15 text-[var(--success)]"
                    : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                }`}
              >
                {stage.done && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{stage.label}: {stage.done ? "Done" : "Not yet"}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {lesson.dayNumber > 1 && (
              <Link
                href={`/learn/${lesson.dayNumber - 1}`}
                className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Day {lesson.dayNumber - 1}</span>
              </Link>
            )}
            {lesson.dayNumber < totalDays &&
              (progress.exitCheckPassed ? (
                <Link
                  href={`/learn/${lesson.dayNumber + 1}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                >
                  <span>Day {lesson.dayNumber + 1}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <button
                  type="button"
                  aria-disabled="true"
                  onClick={() =>
                    triggerDangerFeedback(
                      "next-day",
                      `Complete all 3 steps (1. Listen, 2. Read & write, 3. Practice) before moving to Day ${lesson.dayNumber + 1}.`
                    )
                  }
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    dangerShakeTarget === "next-day"
                      ? "animate-danger-shake border-[var(--danger)] bg-[var(--danger)]/10 text-[var(--danger)]"
                      : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] hover:border-[var(--danger)]/60 hover:text-[var(--danger)]"
                  }`}
                >
                  <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Day {lesson.dayNumber + 1}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ))}
          </div>
        </div>

        {!isSignedIn &&
          !guestPromptDismissed &&
          (progress.voiceCompleted || progress.textCompleted || progress.qaCompleted) && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--accent)]/35 bg-[var(--accent)]/10 px-4 py-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--text)]">
                  Save your Day {lesson.dayNumber} progress & unlock Days 3-60
                </p>
                <p className="text-[var(--text-muted)]">
                  Create a free account to carry your preview progress forward, save smart memory
                  review cards, and remove the 3-turn guest AI limit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/auth?mode=signup&previewDay=${lesson.dayNumber}`}
                  className="inline-flex min-h-[36px] items-center rounded-md bg-[var(--accent)] px-3 py-1.5 font-semibold text-white hover:opacity-95"
                >
                  Create free account
                </Link>
                <button
                  type="button"
                  onClick={() => setGuestPromptDismissed(true)}
                  className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Keep browsing as guest
                </button>
              </div>
            </div>
          )}
      </section>

      {/* Sequential Daily Learning Stepper: 1. Listen -> 2. Read & write -> 3. Practice */}
      <nav
        aria-label="Daily learning steps"
        className="lesson-tabs grid grid-cols-3 gap-1 rounded-lg bg-[var(--surface-muted)] p-1"
      >
        {(
          [
            {
              id: "voice" as const,
              number: 1,
              label: "1. Listen",
              done: progress.voiceCompleted,
              unlocked: true,
              icon: Volume2,
            },
            {
              id: "text" as const,
              number: 2,
              label: "2. Read & write",
              done: progress.textCompleted,
              unlocked: isStepUnlocked("text", progress),
              icon: Keyboard,
            },
            {
              id: "qa" as const,
              number: 3,
              label: "3. Practice",
              done: progress.qaCompleted,
              unlocked: isStepUnlocked("qa", progress),
              icon: MessageSquare,
            },
          ] as const
        ).map((step) => {
          const isCurrent = activeStep === step.id;
          const isShaking =
            (step.id === "text" && dangerShakeTarget === "step-text") ||
            (step.id === "qa" && dangerShakeTarget === "step-qa");
          const Icon = step.done ? CheckCircle2 : step.unlocked ? step.icon : Lock;
          return (
            <button
              key={step.id}
              type="button"
              aria-current={isCurrent ? "step" : undefined}
              aria-disabled={!step.unlocked}
              onClick={() => selectStep(step.id)}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
                isCurrent
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-xs"
                  : step.done
                    ? "text-[var(--success)] hover:bg-[var(--surface)]/60"
                    : step.unlocked
                      ? "text-[var(--text-muted)] hover:text-[var(--text)]"
                      : isShaking
                        ? "animate-danger-shake bg-[var(--danger)]/10 text-[var(--danger)]"
                        : "cursor-not-allowed text-[var(--text-muted)]/60 opacity-75"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{step.label}</span>
            </button>
          );
        })}
      </nav>

      <TimedFeedbackBanner
        variant="info"
        message={progressNotice}
        onDismiss={() => setProgressNotice(null)}
      />

      <TimedFeedbackBanner
        variant="error"
        message={stepLockMessage}
        onDismiss={() => setStepLockMessage(null)}
      />

      {/* Step 1: Listen (Voice, Vocabulary & Model Dialogue) */}
      {activeStep === "voice" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs">
            <div>
              <span className="font-bold text-[var(--primary)]">Step 1 Task:</span>{" "}
              <span className="text-[var(--text)]">
                Listen to the phrases below, then complete <strong>Record Pronunciation</strong> (or
                the typed Speaking Check if your browser blocks the mic) to unlock Step 2.
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                progress.voiceCompleted
                  ? "bg-[var(--success)]/15 text-[var(--success)]"
                  : "bg-[var(--accent)]/10 text-[var(--accent)]"
              }`}
            >
              {progress.voiceCompleted ? "Step 1 Done" : "Speaking Check Required"}
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl p-5 washi-card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--text)]">Core Speech Pattern</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAbLoopActive((prev) => !prev)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold btn-tactile ${
                      abLoopActive
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{abLoopActive ? "Stop A-B Loop" : "A-B Shadow Loop"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => speakPreview(lesson.corePattern.japanese, "A", "core")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-white btn-tactile"
                  >
                    {activeAudioKey === "core" && audioPlaybackState === "loading" ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {activeAudioKey === "core" && audioPlaybackState === "loading"
                        ? "Loading..."
                        : `Listen (${playbackRate}x)`}
                    </span>
                  </button>
                </div>
              </div>
              {abLoopActive && (
                <div className="mt-3 flex items-center gap-2 rounded-md border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-2 text-xs font-semibold text-[var(--text)]">
                  <Timer className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>
                    Shadowing pause{shadowTimerSec !== null ? `: speak in ${shadowTimerSec}s` : "..."}
                  </span>
                </div>
              )}
              <TimedFeedbackBanner
                variant="error"
                message={audioNotice}
                onDismiss={() => setAudioNotice(null)}
                className="mt-2"
              />
              <p className="mt-4 font-jp text-2xl font-bold text-[var(--text)]">
                {lesson.corePattern.japanese}
              </p>
              {showKanaHint && (
                <p className="mt-1 font-jp text-sm text-[var(--text-muted)]">
                  {lesson.corePattern.kana}
                </p>
              )}
              {showRomaji && (
                <p className="mt-1 font-mono text-xs text-[var(--primary)]">
                  {lesson.corePattern.romaji}
                </p>
              )}
              <p className="mt-3 text-sm font-medium text-[var(--text)]">
                {lesson.corePattern.english}
              </p>
              <p className="mt-2 rounded-md bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
                {lesson.corePattern.usageNote}
              </p>
                {lesson.pronunciationFocus && (
                  <p className="mt-2 text-xs text-[var(--text-muted)]">
                    <strong className="text-[var(--text)]">Pronunciation:</strong>{" "}
                    {lesson.pronunciationFocus}
                  </p>
                )}

                <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)]/70 p-3 text-xs">
                  <GurenEmblem
                    size="sm"
                    state={activeAudioKey ? "speaking" : micMode === "recording" ? "listening" : "idle"}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--primary)]">Guren Listening Tip</p>
                    <p className="mt-0.5 text-[var(--text-muted)]">
                      Listen once at normal speed, slow down to 0.75x if needed, then speak aloud or
                      type &ldquo;{lesson.corePattern.romaji}&rdquo; before moving to Step 2.
                    </p>
                  </div>
                </div>

              {/* Guided Speaking / Mic Consent & Non-Mic Typed Alternative */}
              <div className="mt-5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wide text-[var(--primary)]">
                    Step 1 Task: Speaking Check
                  </p>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      progress.voiceCompleted
                        ? "bg-[var(--success)]/15 text-[var(--success)]"
                        : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                    }`}
                  >
                    {progress.voiceCompleted ? "Completed" : "Required to unlock Step 2"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Record yourself saying <strong>{lesson.corePattern.japanese}</strong> aloud, or
                  use the typed speaking check if you are without a microphone or on HTTP mobile.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleMicRecording()}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold text-white btn-tactile ${
                      micMode === "recording" ? "bg-[var(--accent)]" : "bg-[var(--primary)]"
                    }`}
                  >
                    {micMode === "recording" ? (
                      <Square className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Mic className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {micMode === "recording" ? "Stop Recording" : "Record Pronunciation"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMicMode((prev) => (prev === "fallback" ? "idle" : "fallback"));
                    }}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium btn-tactile ${
                      micMode === "fallback"
                        ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                    }`}
                  >
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                    <span>Use Text Fallback</span>
                  </button>
                </div>
                {micMode === "fallback" && (
                  <form onSubmit={(e) => void submitTypedSpeakingCheck(e)} className="mt-3 space-y-2 border-t border-[var(--border)] pt-3">
                    <label
                      htmlFor="fallback-speaking-input"
                      className="block text-xs font-semibold text-[var(--text)]"
                    >
                      Say the phrase aloud, then type it ({lesson.corePattern.romaji}) to complete Step 1:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <input
                        id="fallback-speaking-input"
                        type="text"
                        value={fallbackTranscript}
                        onChange={(e) => setFallbackTranscript(e.target.value)}
                        placeholder={lesson.corePattern.romaji}
                        className="min-h-[42px] flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)]"
                      />
                      <button
                        type="submit"
                        disabled={fallbackTranscript.trim().length < 2}
                        className="inline-flex min-h-[42px] items-center rounded-md bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 btn-tactile"
                      >
                        Complete Speaking Check
                      </button>
                    </div>
                  </form>
                )}
                {recordedAudioUrl && (
                  <div className="mt-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5">
                    <span className="mb-1 block text-[11px] font-semibold text-[var(--text-muted)]">
                      Your Captured Pronunciation Preview
                    </span>
                    <audio controls src={recordedAudioUrl} className="w-full" />
                  </div>
                )}
                {voiceFeedback?.loading && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Uploading & scoring pronunciation...</span>
                  </p>
                )}
                <TimedFeedbackBanner
                  variant="error"
                  message={voiceFeedback?.error}
                  onDismiss={() =>
                    setVoiceFeedback((prev) => (prev ? { ...prev, error: undefined } : null))
                  }
                  className="mt-2"
                />
                {voiceFeedback?.summary && (
                  <div className="mt-2 rounded-md border border-[var(--success)]/30 bg-[var(--success)]/10 p-2.5 text-xs text-[var(--text)]">
                    <p>{voiceFeedback.summary}</p>
                    {voiceFeedback.rubric && (
                      <p className="mt-1 font-mono text-[11px] text-[var(--success)]">
                        Accuracy {voiceFeedback.rubric.accuracy}/5 | Fluency{" "}
                        {voiceFeedback.rubric.fluency}/5 | Mora {voiceFeedback.rubric.moraTiming}/5
                      </p>
                    )}
                    <div className="mt-2.5 border-t border-[var(--border)] pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--primary)]">
                          <GurenEmblem size="xs" state="idle" />
                          <span>Guren Phoneme &amp; Mora Coach</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void playJapaneseAudio(lesson.corePattern.japanese, {
                              rate: 0.75,
                              dayNumber: lesson.dayNumber,
                              onStateChange: (playbackState) => {
                                setActiveAudioKey(playbackState === "idle" ? null : "core-slow");
                                setAudioPlaybackState(playbackState);
                              },
                              onError: (msg) => setAudioNotice(msg),
                            })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 text-[11px] font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {activeAudioKey === "core-slow" && audioPlaybackState === "loading"
                              ? "Loading..."
                              : "Slow Replay (0.75x)"}
                          </span>
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {buildPhonemeCoachChips({
                          japanese: lesson.corePattern.japanese,
                          kana: lesson.corePattern.kana,
                          romaji: lesson.corePattern.romaji,
                          moraTimingScore: voiceFeedback.rubric?.moraTiming,
                        }).map((chip) => (
                          <div
                            key={chip.id}
                            className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="font-semibold text-[var(--primary)]">
                              {chip.label}:
                            </span>{" "}
                            <span className="text-[var(--text-muted)]">{chip.detail}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    {voiceFeedback.guestZeroRetention && (
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Zero-retention guest assessment: audio analyzed in memory and discarded
                        {guestVoiceRemaining !== null
                          ? ` (${guestVoiceRemaining} guest check${guestVoiceRemaining === 1 ? "" : "s"} left)`
                          : "."}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-base font-bold text-[var(--text)]">Model Dialogue</h2>
              <ul className="mt-4 space-y-3">
                {lesson.dialogue.map((turn) => (
                  <li
                    key={turn.sequenceNumber}
                    className="flex items-start justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div>
                      <span className="inline-block rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-xs font-bold text-[var(--primary)]">
                        Speaker {turn.speaker}
                      </span>
                      <p className="mt-1 font-jp text-base font-semibold text-[var(--text)]">
                        {turn.japaneseText}
                      </p>
                      {showKanaHint && (
                        <p className="font-jp text-xs text-[var(--text-muted)]">{turn.kanaText}</p>
                      )}
                      {showRomaji && (
                        <p className="font-mono text-xs text-[var(--primary)]">{turn.romajiText}</p>
                      )}
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{turn.englishText}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Play speaker ${turn.speaker} line ${turn.sequenceNumber}`}
                      onClick={() =>
                        speakPreview(
                          turn.japaneseText,
                          turn.speaker,
                          `turn-${turn.sequenceNumber}`
                        )
                      }
                      className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] hover:bg-[var(--surface-muted)]"
                    >
                      {activeAudioKey === `turn-${turn.sequenceNumber}` &&
                      audioPlaybackState === "loading" ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Vocabulary Deck */}
          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text)]">
              Lesson Vocabulary ({lesson.vocabulary.length} items)
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {lesson.vocabulary.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3"
                >
                  <div>
                    <p className="font-jp text-base font-bold text-[var(--text)]">{item.japanese}</p>
                    {showKanaHint && (
                      <p className="font-jp text-xs text-[var(--text-muted)]">{item.kana}</p>
                    )}
                    {showRomaji && (
                      <p className="font-mono text-xs text-[var(--primary)]">{item.romaji}</p>
                    )}
                    <p className="mt-1 text-xs font-medium text-[var(--text)]">{item.english}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Listen to ${item.japanese}`}
                    onClick={() => speakPreview(item.japanese, "A", `vocab-${item.id}`)}
                    className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--primary)]"
                  >
                    {activeAudioKey === `vocab-${item.id}` && audioPlaybackState === "loading" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            <p className="text-xs text-[var(--text-muted)]">
              {progress.voiceCompleted
                ? "Step 1 complete. Ready to practice Japanese characters and typing."
                : "Complete Record Pronunciation or Use Text Fallback above to unlock Step 2."}
            </p>
            <button
              type="button"
              disabled={!progress.voiceCompleted}
              onClick={() => selectStep("text")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45 btn-tactile"
            >
              <span>Continue to Step 2: Read &amp; write</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Read & write (Script Track, Stroke Pad & Server-Graded IME Drill) */}
      {activeStep === "text" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs lg:col-span-2">
            <div>
              <span className="font-bold text-[var(--primary)]">Step 2 Task:</span>{" "}
              <span className="text-[var(--text)]">
                Practice today&apos;s characters (or Kana Lab), then pass the{" "}
                <strong>Japanese Typing Check</strong> below to unlock Step 3.
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                progress.textCompleted
                  ? "bg-[var(--success)]/15 text-[var(--success)]"
                  : "bg-[var(--accent)]/10 text-[var(--accent)]"
              }`}
            >
              {progress.textCompleted ? "Step 2 Done" : "Typing Check Required"}
            </span>
          </div>

          <section className="space-y-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text)]">
              Characters to Learn ({lesson.scriptFocus.track})
            </h2>
            {lesson.scriptFocus.characters.length > 0 ? (
              <>
                <p className="text-xs text-[var(--text-muted)]">
                  Tap any character to hear pronunciation and practice tracing strokes below.
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {lesson.scriptFocus.characters.map((item, idx) => (
                    <button
                      key={item.char}
                      type="button"
                      onClick={() => {
                        setSelectedCharIndex(idx);
                        speakPreview(item.char);
                      }}
                      className={`flex min-h-[76px] flex-col items-center justify-center rounded-md border p-2 transition-colors ${
                        selectedCharIndex === idx
                          ? "border-[var(--primary)] bg-[var(--primary)]/5"
                          : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)]"
                      }`}
                    >
                      <span className="font-jp text-2xl font-bold text-[var(--text)]">
                        {item.char}
                      </span>
                      <span className="mt-1 font-mono text-xs text-[var(--primary)]">
                        {item.romaji}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {item.strokes} strokes
                      </span>
                    </button>
                  ))}
                </div>
                {activeScriptChar && (
                  <div className="space-y-3">
                    <StrokeCanvas
                      character={activeScriptChar.char}
                      romaji={activeScriptChar.romaji}
                      strokeCount={activeScriptChar.strokes}
                    />
                    <div className="flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3 text-xs">
                      <GurenEmblem size="sm" state="idle" />
                      <div>
                        <p className="font-semibold text-[var(--primary)]">
                          Guren Script Note - {activeScriptChar.char} ({activeScriptChar.romaji})
                        </p>
                        <p className="mt-0.5 text-[var(--text-muted)]">
                          Trace {activeScriptChar.strokes} clean stroke
                          {activeScriptChar.strokes === 1 ? "" : "s"} following the guide grid, then
                          type &ldquo;{activeScriptChar.romaji}&rdquo; in the check card to link sound
                          and handwriting.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[var(--text-muted)]">
                  Review and reinforce Hiragana, Katakana, and core Kanji from Modules 1-4 inside the
                  Kana Lab.
                </p>
                <Link
                  href="/kana"
                  className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
                >
                  Open Kana & Stroke Lab
                </Link>
              </div>
            )}
          </section>

          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text)]">
              Japanese Typing Check
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Type English letters (called romaji, e.g.{" "}
              <code className="font-mono">konnichiwa</code>) to turn them into Japanese writing
              (hiragana), or paste Japanese directly.
            </p>
            {imeExercises.map((ex) => {
              const state = gradeResults[ex.id];
              return (
                <div key={ex.id} className="mt-3 space-y-3">
                  <p className="text-sm font-medium text-[var(--text)]">{ex.prompt}</p>
                  <input
                    type="text"
                    value={imeInput}
                    onChange={(e) => setImeInput(e.target.value)}
                    placeholder="Type English letters (romaji) or Japanese..."
                    className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
                  />
                  <div className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                    <span className="block text-xs font-semibold text-[var(--text-muted)]">
                      Japanese Preview (auto-typed from English letters)
                    </span>
                    <p className="mt-1 min-h-[28px] font-jp text-xl font-bold text-[var(--text)]">
                      {convertedKana || " "}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!imeInput.trim() || state?.loading}
                    onClick={() => void submitExerciseAnswer(ex.id, imeInput, "textCompleted")}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {state?.loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Check Answer</span>
                  </button>
                  {state?.error && (
                    <p className="text-xs font-medium text-[var(--danger)]">{state.error}</p>
                  )}
                  {state?.correct !== undefined && (
                    <div
                      className={`flex items-start gap-2 rounded-md border p-3 text-xs ${
                        state.correct
                          ? "border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--text)]"
                          : "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--text)]"
                      }`}
                    >
                      {state.correct ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--danger)]" />
                      )}
                      <div>
                        <p className="font-semibold">
                          {state.correct ? "Correct" : "Needs another look"}
                        </p>
                        <p className="mt-0.5 text-[var(--text-muted)]">{state.explanation}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4 lg:col-span-2">
            <button
              type="button"
              onClick={() => selectStep("voice")}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Step 1: Listen</span>
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs text-[var(--text-muted)]">
                {progress.textCompleted
                  ? "Step 2 complete. Quick Quiz and Guren Practice are unlocked."
                  : "Pass the Japanese Typing Check above to unlock Step 3."}
              </p>
              <button
                type="button"
                disabled={!progress.textCompleted}
                onClick={() => selectStep("qa")}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45 btn-tactile"
              >
                <span>Continue to Step 3: Practice</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Practice (Server-Graded Diagnostic Q&A + Phase 1 AI Roleplay) */}
      {activeStep === "qa" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs lg:col-span-2">
            <span className="font-semibold text-[var(--text)]">
              Step 3 Checklist to complete Day {lesson.dayNumber}:
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  mcqPassed || progress.qaCompleted ? "text-[var(--success)]" : "text-[var(--text-muted)]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Quick Check Quiz: {mcqPassed || progress.qaCompleted ? "Passed" : "Pending"}
              </span>
              <span
                className={`inline-flex items-center gap-1 font-semibold ${
                  roleplayCompleted || guestLimitReached || progress.qaCompleted
                    ? "text-[var(--success)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Guren Practice (1+ reply):{" "}
                {roleplayCompleted || guestLimitReached || progress.qaCompleted ? "Done" : "Pending"}
              </span>
            </div>
          </div>
          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-base font-bold text-[var(--text)]">Quick Understanding Check</h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Choose the answer that best fits today&apos;s phrase.
            </p>
            {mcqExercises.map((ex) => {
              const chosen = selectedChoices[ex.id];
              const state = gradeResults[ex.id];
              return (
                <div key={ex.id} className="mt-3">
                  <p className="text-sm text-[var(--text)]">{ex.prompt}</p>
                  <div className="mt-3 space-y-2">
                    {ex.choices?.map((choice) => {
                      const isSelected = chosen === choice.id;
                      const showStatus = isSelected && state?.correct !== undefined;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          disabled={state?.loading}
                          onClick={() => {
                            setSelectedChoices((prev) => ({ ...prev, [ex.id]: choice.id }));
                            setGurenExplanations((prev) => {
                              if (!(ex.id in prev)) return prev;
                              const next = { ...prev };
                              delete next[ex.id];
                              return next;
                            });
                            void submitExerciseAnswer(ex.id, choice.id, "qaCompleted");
                          }}
                          className={`flex min-h-[44px] w-full items-center justify-between rounded-md border px-3.5 py-2 text-left text-sm font-medium ${
                            showStatus
                              ? state.correct
                                ? "border-[var(--success)] bg-[var(--success)]/10 text-[var(--text)]"
                                : "border-[var(--danger)] bg-[var(--danger)]/10 text-[var(--text)]"
                              : isSelected
                                ? "border-[var(--primary)] bg-[var(--surface-muted)] text-[var(--text)]"
                                : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--primary)]"
                          }`}
                        >
                          <span>{choice.label}</span>
                          {showStatus &&
                            (state.correct ? (
                              <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-[var(--danger)]" />
                            ))}
                        </button>
                      );
                    })}
                  </div>
                  {state?.loading && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Checking answer on server...</span>
                    </p>
                  )}
                  {state?.error && (
                    <p className="mt-2 text-xs text-[var(--danger)]">{state.error}</p>
                  )}
                  {state?.explanation && (
                    <div className="mt-3 space-y-2 rounded-md bg-[var(--surface-muted)] p-3 text-xs text-[var(--text)]">
                      <p>{state.explanation}</p>
                      {state.correct === false && chosen && (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={gurenExplanations[ex.id]?.loading}
                            onClick={async () => {
                              setGurenExplanations((prev) => ({
                                ...prev,
                                [ex.id]: { loading: true },
                              }));
                              try {
                                const res = await fetch("/api/lessons/explain", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    exerciseId: ex.id,
                                    selectedChoiceId: chosen,
                                  }),
                                });
                                const data = (await res.json()) as {
                                  explanation?: string;
                                  error?: string;
                                };
                                if (!res.ok || !data.explanation) {
                                  setGurenExplanations((prev) => ({
                                    ...prev,
                                    [ex.id]: {
                                      loading: false,
                                      error: data.error ?? "Guren could not explain right now.",
                                    },
                                  }));
                                  return;
                                }
                                setGurenExplanations((prev) => ({
                                  ...prev,
                                  [ex.id]: { loading: false, text: data.explanation },
                                }));
                              } catch {
                                setGurenExplanations((prev) => ({
                                  ...prev,
                                  [ex.id]: {
                                    loading: false,
                                    error: "Network error contacting Guren.",
                                  },
                                }));
                              }
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)] disabled:opacity-60"
                          >
                            <GurenEmblem
                              size="xs"
                              state={gurenExplanations[ex.id]?.loading ? "thinking" : "idle"}
                            />
                            <span>
                              {gurenExplanations[ex.id]?.loading
                                ? "Asking Guren..."
                                : "Ask Guren why"}
                            </span>
                          </button>
                          {gurenExplanations[ex.id]?.error && (
                            <p role="alert" className="mt-1.5 text-[var(--danger)]">
                              {gurenExplanations[ex.id]?.error}
                            </p>
                          )}
                          {gurenExplanations[ex.id]?.text && (
                            <div
                              role="status"
                              className="mt-2 rounded border border-[var(--primary)]/20 bg-[var(--surface)] p-2.5 text-[var(--text)] animate-step-in"
                            >
                              <strong className="text-[var(--primary)]">Guren: </strong>
                              {gurenExplanations[ex.id]?.text}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-base font-bold text-[var(--text)]">
                <GurenEmblem
                  size="sm"
                  state={roleplayLoading ? "thinking" : "idle"}
                />
                <span>Guren - Roleplay Practice (Day 1-{lesson.dayNumber} Scope)</span>
              </h2>
              <span className="rounded bg-[var(--surface-muted)] px-2 py-0.5 text-xs font-semibold text-[var(--primary)]">
                Role: {lesson.roleplay.aiPersona}
              </span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Goal: {lesson.roleplay.scenarioGoal}
            </p>

            <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {roleplayMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-md border p-3 text-xs ${
                    msg.role === "assistant"
                      ? "border-[var(--border)] bg-[var(--bg)]"
                      : "border-[var(--primary)]/30 bg-[var(--primary)]/5"
                  }`}
                >
                  <p className="font-semibold text-[var(--primary)]">
                    {msg.role === "assistant" ? `Guren (${lesson.roleplay.aiPersona})` : "You"}
                  </p>
                  <p className="mt-1 font-jp text-sm font-semibold text-[var(--text)]">
                    {msg.japaneseText}
                  </p>
                  {msg.kanaText && showKanaHint && msg.kanaText !== msg.japaneseText && (
                    <p className="font-jp text-xs text-[var(--text-muted)]">{msg.kanaText}</p>
                  )}
                  {msg.romajiText && showRomaji && (
                    <p className="font-mono text-[11px] text-[var(--primary)]">{msg.romajiText}</p>
                  )}
                  {msg.hintEn && (
                    <p className="mt-1 text-[var(--text-muted)]">Hint: {msg.hintEn}</p>
                  )}
                  {msg.correctionNote && (
                    <p className="mt-1 rounded bg-[var(--surface-muted)] px-2 py-1 text-[var(--text)]">
                      Guren: {msg.correctionNote}
                    </p>
                  )}
                  {msg.rubric && (
                    <p className="mt-1 font-mono text-[11px] text-[var(--success)]">
                      Rubric: Relevance {msg.rubric.relevance}/5 | Vocab {msg.rubric.vocabulary}/5 |
                      Grammar {msg.rubric.grammar}/5
                    </p>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={(e) => void handleRoleplaySubmit(e)} className="mt-4 space-y-2">
              <label
                htmlFor="roleplay-input"
                className="block text-xs font-semibold text-[var(--text)]"
              >
                Reply in Japanese (or romaji)
              </label>
              <div className="flex gap-2">
                <input
                  id="roleplay-input"
                  type="text"
                  value={roleplayInput}
                  disabled={roleplayLoading || guestLimitReached || Boolean(aiQuotaPause)}
                  onChange={(e) => setRoleplayInput(e.target.value)}
                  placeholder={
                    aiQuotaPause
                      ? "Guren is paused while daily AI quota resets"
                      : guestLimitReached
                        ? "Guest Guren preview limit reached (3/3)"
                        : "Reply to Guren..."
                  }
                  className="min-h-[44px] flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={
                    !roleplayInput.trim() ||
                    roleplayLoading ||
                    guestLimitReached ||
                    Boolean(aiQuotaPause)
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-55"
                >
                  {roleplayLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Send</span>
                </button>
              </div>
            </form>

            {aiQuotaPause && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3 text-xs"
              >
                <p className="font-semibold text-[var(--text)]">Guren AI Tutor Temporarily Paused</p>
                <p className="mt-1 text-[var(--text-muted)]">{aiQuotaPause.message}</p>
                <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[var(--text)]">
                  {aiQuotaPause.alternatives.map((alt) => (
                    <li key={alt}>{alt}</li>
                  ))}
                </ul>
                {!roleplayCompleted && (
                  <button
                    type="button"
                    onClick={() => {
                      roleplayCompletedRef.current = true;
                      setRoleplayCompleted(true);
                      if (mcqPassedRef.current && !progressRef.current.qaCompleted) {
                        void persistProgressPatch({ qaCompleted: true });
                      }
                    }}
                    className="mt-2.5 inline-flex min-h-[36px] items-center rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-semibold text-[var(--primary)] hover:bg-[var(--surface-muted)]"
                  >
                    Use starter dialogue self-review to complete Roleplay
                  </button>
                )}
              </div>
            )}

            {!isSignedIn && guestTurnsRemaining !== null && !guestLimitReached && (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Guest preview allowance: {guestTurnsRemaining} of 3 Guren turns remaining.
              </p>
            )}

            {guestLimitReached && (
              <div className="mt-3 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 p-3 text-xs">
                <p className="font-semibold text-[var(--text)]">
                  You completed your 3-turn guest Guren preview.
                </p>
                <p className="mt-0.5 text-[var(--text-muted)]">
                  Sign up free to keep conversing with Guren and carry your Day{" "}
                  {lesson.dayNumber} progress forward.
                </p>
                <Link
                  href={`/auth?mode=signup&previewDay=${lesson.dayNumber}`}
                  className="mt-2 inline-flex min-h-[36px] items-center rounded-md bg-[var(--accent)] px-3 py-1.5 font-semibold text-white hover:opacity-95"
                >
                  Sign up free to continue
                </Link>
              </div>
            )}

            <TimedFeedbackBanner
              variant="error"
              message={!guestLimitReached ? roleplayError : null}
              onDismiss={() => setRoleplayError(null)}
              className="mt-2"
            />
          </section>

          {/* Lesson-Anchored Q&A & FAQs */}
          <section className="rounded-xl p-5 lg:col-span-2 washi-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text)]">
                  Lesson Q&A & Common Questions (Day {lesson.dayNumber})
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Ask about grammar nuances, polite usage, or pronunciation for this lesson.
                </p>
              </div>
              <span className="rounded bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary)]">
                {qaThreads.length} thread(s)
              </span>
            </div>

            {qaThreads.length > 0 ? (
              <ul className="mt-4 space-y-2.5">
                {qaThreads.map((thread) => (
                  <li
                    key={thread.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--bg)] p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--text)]">{thread.title}</span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {thread.isPinnedFaq ? "Pinned FAQ - " : ""}
                        {thread.authorName}
                      </span>
                    </div>
                    <p className="mt-1 text-[var(--text-muted)]">{thread.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-md border border-dashed border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--text-muted)]">
                No questions posted for Day {lesson.dayNumber} yet. Ask the first question below.
              </p>
            )}

            {isSignedIn ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (qaSubmitting || !qaTitle.trim() || !qaBody.trim()) return;
                  setQaSubmitting(true);
                  setQaError(null);
                  try {
                    const res = await fetch("/api/lessons/qa", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        dayNumber: lesson.dayNumber,
                        title: qaTitle,
                        body: qaBody,
                      }),
                    });
                    const data = (await res.json()) as {
                      thread?: LessonQaThreadView;
                      error?: string;
                    };
                    if (!res.ok || !data.thread) {
                      setQaError(data.error ?? "Unable to submit question.");
                      return;
                    }
                    setQaThreads((prev) => [data.thread!, ...prev]);
                    setQaTitle("");
                    setQaBody("");
                  } catch {
                    setQaError("Network error while posting question.");
                  } finally {
                    setQaSubmitting(false);
                  }
                }}
                className="mt-4 space-y-2.5 border-t border-[var(--border)] pt-4"
              >
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={qaTitle}
                    onChange={(e) => setQaTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Question summary (e.g. Particle は vs が)"
                    className="min-h-[42px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--text)]"
                  />
                  <input
                    type="text"
                    value={qaBody}
                    onChange={(e) => setQaBody(e.target.value)}
                    maxLength={800}
                    placeholder="Add details or an example phrase..."
                    className="min-h-[42px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--text)] sm:col-span-2"
                  />
                </div>
                <TimedFeedbackBanner
                  variant="error"
                  message={qaError}
                  onDismiss={() => setQaError(null)}
                />
                <button
                  type="submit"
                  disabled={qaSubmitting || qaTitle.trim().length < 3 || qaBody.trim().length < 5}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-55 btn-tactile"
                >
                  {qaSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Post Lesson Question</span>
                </button>
              </form>
            ) : (
              <p className="mt-4 text-xs text-[var(--text-muted)]">
                <Link
                  href={`/auth?next=/learn/${lesson.dayNumber}`}
                  className="font-semibold text-[var(--primary)] underline"
                >
                  Sign in
                </Link>{" "}
                to ask a question or bookmark FAQs on this day.
              </p>
            )}
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 py-4 lg:col-span-2">
            <button
              type="button"
              onClick={() => selectStep("text")}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] btn-tactile"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Step 2: Read &amp; write</span>
            </button>

            {progress.exitCheckPassed ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Day {lesson.dayNumber} Complete</span>
                </span>
                <ShareProgressButton
                  target={{
                    kind: "progress",
                    completedCount: lesson.dayNumber,
                    currentDay: Math.min(totalDays, lesson.dayNumber + 1),
                    lessonTitle: lesson.title,
                  }}
                />
                {!isSignedIn && lesson.dayNumber >= 2 ? (
                  <Link
                    href={`/auth?mode=signup&previewDay=${lesson.dayNumber}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
                  >
                    <span>Create free account for Day 3</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : lesson.dayNumber < totalDays ? (
                  <Link
                    href={`/learn/${lesson.dayNumber + 1}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
                  >
                    <span>Continue to Day {lesson.dayNumber + 1}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link
                    href="/review"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-semibold text-white btn-tactile"
                  >
                    <span>Open Smart Memory Review</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Complete both the Quick Understanding Check and 1 Guren reply above to finish Day{" "}
                {lesson.dayNumber}.
              </p>
            )}
          </div>

          {progress.exitCheckPassed && (
            <div className="lg:col-span-2">
              <SharePromptBanner
                promptKey={`lesson:day-${lesson.dayNumber}`}
                headline={`Day ${lesson.dayNumber} complete!`}
                subtext={`You finished "${lesson.title}". Share your milestone or save it for later.`}
                target={{
                  kind: "progress",
                  completedCount: lesson.dayNumber,
                  currentDay: Math.min(totalDays, lesson.dayNumber + 1),
                  lessonTitle: lesson.title,
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
