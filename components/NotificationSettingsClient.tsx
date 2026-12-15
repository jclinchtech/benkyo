"use client";

import { useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Clock,
  RotateCcw,
  Share2,
} from "lucide-react";
import { dispatchBrowserReminderNotification } from "@/components/LessonReminderScheduler";
import { TimedFeedbackBanner } from "@/components/TimedFeedbackBanner";
import {
  buildDailyReminderPayload,
  DEFAULT_REMINDER_SETTINGS,
  DEFAULT_REMINDER_TIME,
  formatReminderTimeLabel,
  getLocalDateKey,
  readLessonReminderSettings,
  REMINDER_CHANGED_EVENT,
  writeLessonReminderSettings,
  type LessonReminderSettings,
} from "@/lib/notifications/lesson-reminder";
import {
  DEFAULT_SHARE_PROMPT_SETTINGS,
  disableSharePromptNever,
  readSharePromptSettings,
  resetSharePromptPreference,
  SHARE_PROMPT_CHANGED_EVENT,
  type SharePromptSettings,
} from "@/lib/share/progress-share";

type BrowserPermissionState = NotificationPermission | "unsupported" | "checking";

const TIME_PRESETS = [
  { value: "08:00", label: "8:00 AM" },
  { value: "10:00", label: "10:00 AM (Default)" },
  { value: "18:00", label: "6:00 PM" },
  { value: "20:30", label: "8:30 PM" },
] as const;

interface NotificationSettingsClientProps {
  initialDay?: number;
  initialLessonTitle?: string;
  isSignedIn?: boolean;
}

function subscribeReminderStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(REMINDER_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(REMINDER_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function subscribeShareStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(SHARE_PROMPT_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SHARE_PROMPT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function subscribeClientMount(): () => void {
  return () => {};
}

function getClientPermissionSnapshot(): BrowserPermissionState {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

/**
 * Interactive settings panel for configuring the daily 10:00 AM browser lesson reminder
 * synced to the user's current active lesson day, plus milestone sharing preferences.
 */
export function NotificationSettingsClient({
  initialDay = 1,
  initialLessonTitle,
  isSignedIn = false,
}: NotificationSettingsClientProps) {
  const mounted = useSyncExternalStore(
    subscribeClientMount,
    () => true,
    () => false
  );
  const settings: LessonReminderSettings = useSyncExternalStore(
    subscribeReminderStore,
    readLessonReminderSettings,
    () => DEFAULT_REMINDER_SETTINGS
  );
  const shareSettings: SharePromptSettings = useSyncExternalStore(
    subscribeShareStore,
    readSharePromptSettings,
    () => DEFAULT_SHARE_PROMPT_SETTINGS
  );
  const livePermission = useSyncExternalStore(
    subscribeReminderStore,
    getClientPermissionSnapshot,
    () => "checking" as BrowserPermissionState
  );
  const [permissionOverride, setPermissionOverride] = useState<BrowserPermissionState | null>(null);
  const permission = permissionOverride ?? livePermission;

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareStatusMessage, setShareStatusMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const activeDay = isSignedIn ? initialDay : settings.preferredDay ?? initialDay;
  const activeTitle = isSignedIn
    ? initialLessonTitle
    : settings.preferredLessonTitle ?? initialLessonTitle;

  async function requestBrowserPermission(): Promise<NotificationPermission | "unsupported"> {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      setPermissionOverride("unsupported");
      return "unsupported";
    }
    if (Notification.permission === "granted") {
      setPermissionOverride("granted");
      return "granted";
    }
    try {
      const result = await Notification.requestPermission();
      setPermissionOverride(result);
      return result;
    } catch {
      setPermissionOverride(Notification.permission);
      return Notification.permission;
    }
  }

  async function handleToggleEnabled() {
    setErrorMessage(null);
    setStatusMessage(null);

    if (settings.enabled) {
      writeLessonReminderSettings({ enabled: false });
      setStatusMessage("Daily lesson browser notifications paused.");
      return;
    }

    const nextPerm = await requestBrowserPermission();
    if (nextPerm === "unsupported") {
      setErrorMessage(
        "This browser does not support Web Notifications here. On iOS Safari, add BENKYO Shimatsu to your Home Screen first, then reopen from the icon."
      );
      return;
    }
    if (nextPerm !== "granted") {
      writeLessonReminderSettings({ enabled: false });
      setErrorMessage(
        "Notifications are currently blocked by your browser. Click the site lock/tune icon in your browser address bar, set Notifications to Allow, and try again."
      );
      return;
    }

    const updated = writeLessonReminderSettings({
      enabled: true,
      preferredDay: activeDay,
      preferredLessonTitle: activeTitle,
    });
    setStatusMessage(
      `Saved: daily reminder turned on for ${formatReminderTimeLabel(updated.time)} (Day ${activeDay}).`
    );
  }

  function handleTimeChange(nextTime: string) {
    setErrorMessage(null);
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(nextTime)) return;
    const updated = writeLessonReminderSettings({
      time: nextTime,
      lastNotifiedDate: null,
    });
    setStatusMessage(
      `Reminder time updated to ${formatReminderTimeLabel(updated.time)}${
        updated.enabled ? "." : " (turn on the switch above to activate)."
      }`
    );
  }

  function handleRuleToggle(key: "onlyWhenIncomplete" | "quietWeekends", value: boolean) {
    setErrorMessage(null);
    writeLessonReminderSettings({ [key]: value });
    setStatusMessage("Notification preference saved.");
  }

  function handleResetDefault() {
    setErrorMessage(null);
    writeLessonReminderSettings({
      time: DEFAULT_REMINDER_TIME,
      onlyWhenIncomplete: true,
      quietWeekends: false,
      lastNotifiedDate: null,
      preferredDay: activeDay,
      preferredLessonTitle: activeTitle,
    });
    setStatusMessage("Reminder time reset to the 10:00 AM default.");
  }

  async function handleSendTest() {
    setTesting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const nextPerm = await requestBrowserPermission();
      if (nextPerm !== "granted") {
        setErrorMessage(
          nextPerm === "unsupported"
            ? "Browser notifications are unsupported in this context."
            : "Notification permission is not granted yet. Allow notifications in browser site settings to test."
        );
        return;
      }

      const payload = buildDailyReminderPayload(activeDay, new Date(), activeTitle);
      const sent = await dispatchBrowserReminderNotification({
        ...payload,
        title: `Test Reminder - ${payload.title}`,
        tag: `benkyo-test-${Date.now()}`,
      });
      if (sent) {
        setStatusMessage(
          `Test notification sent for Day ${activeDay}${activeTitle ? ` (${activeTitle})` : ""}.`
        );
      } else {
        setErrorMessage(
          "Your browser prevented displaying the notification. Check OS Do Not Disturb or site permissions."
        );
      }
    } finally {
      setTesting(false);
    }
  }

  const todayKey = mounted ? getLocalDateKey() : "";
  const completedToday = Boolean(mounted && settings.completedTodayDate === todayKey);

  return (
    <div className="space-y-6">
      <section
        id="notifications"
        aria-labelledby="notifications-heading"
        className="rounded-2xl p-6 sm:p-8 washi-card"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary)]/10 text-[var(--primary)]">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="notifications-heading" className="font-serif text-2xl font-bold text-[var(--text)]">
                Daily Lesson Notifications
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                Get a gentle browser reminder for your active lesson each day (default{" "}
                <strong>10:00 AM</strong> local time).
              </p>
              <p className="mt-1.5 text-xs font-semibold text-[var(--primary)]">
                Scheduled Lesson Target: Day {activeDay}
                {activeTitle ? ` - ${activeTitle}` : ""}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              permission === "granted" && settings.enabled
                ? "bg-[var(--success)]/12 text-[var(--success)]"
                : permission === "denied" || permission === "unsupported"
                  ? "bg-[var(--danger)]/10 text-[var(--danger)]"
                  : "bg-[var(--surface-muted)] text-[var(--primary)]"
            }`}
          >
            {permission === "granted" && settings.enabled ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Active ({formatReminderTimeLabel(settings.time)})</span>
              </>
            ) : permission === "denied" ? (
              <>
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Blocked in Browser</span>
              </>
            ) : permission === "unsupported" ? (
              <>
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Browser Unsupported</span>
              </>
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{settings.enabled ? "Permission Needed" : "Paused"}</span>
              </>
            )}
          </span>
        </div>

        {/* Main Enable Switch */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4">
          <div>
            <p className="text-sm font-bold text-[var(--text)]">
              Remind me to study Japanese every day
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Prompts once per day at {formatReminderTimeLabel(settings.time)} linking straight to Day {activeDay}.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled && permission === "granted"}
            aria-label="Enable daily lesson browser notification"
            disabled={!mounted || permission === "unsupported"}
            onClick={() => void handleToggleEnabled()}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors btn-tactile disabled:opacity-50 ${
              settings.enabled && permission === "granted"
                ? "bg-[var(--success)] text-white"
                : "border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--primary)]"
            }`}
          >
            {settings.enabled && permission === "granted" ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Enabled</span>
              </>
            ) : (
              <>
                <Bell className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Turn On Reminders</span>
              </>
            )}
          </button>
        </div>

        {/* Time Picker & Quick Presets */}
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="daily-reminder-time"
                className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--primary)]"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reminder Time (Local)</span>
              </label>
              <button
                type="button"
                onClick={handleResetDefault}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset 10:00 AM</span>
              </button>
            </div>

            <input
              id="daily-reminder-time"
              type="time"
              value={settings.time}
              onChange={(e) => handleTimeChange(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-sm font-semibold text-[var(--text)]"
            />

            <div className="flex flex-wrap gap-1.5 pt-1">
              {TIME_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleTimeChange(preset.value)}
                  className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    settings.time === preset.value
                      ? "bg-[var(--primary)] text-white"
                      : "border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Smart Rules */}
          <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-[var(--primary)]">
              Reminder Behavior
            </p>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--text)]">
              <input
                type="checkbox"
                checked={settings.onlyWhenIncomplete}
                onChange={(e) => handleRuleToggle("onlyWhenIncomplete", e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[#1E3A5F]"
              />
              <span>
                <strong className="block">Skip reminder if today&apos;s lesson is already done</strong>
                <span className="text-[var(--text-muted)]">
                  {completedToday
                    ? "Today's lesson is already marked complete."
                    : "Avoids unnecessary alerts once you pass a lesson today."}
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--text)]">
              <input
                type="checkbox"
                checked={settings.quietWeekends}
                onChange={(e) => handleRuleToggle("quietWeekends", e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--border-strong)] accent-[#1E3A5F]"
              />
              <span>
                <strong className="block">Pause notifications on weekends</strong>
                <span className="text-[var(--text-muted)]">
                  Only send study reminders Monday through Friday.
                </span>
              </span>
            </label>
          </div>
        </div>

        {/* Auto-Clearing 5s Reverse-Countdown Feedback */}
        <TimedFeedbackBanner
          variant="error"
          message={errorMessage}
          onDismiss={() => setErrorMessage(null)}
          className="mt-4"
        />

        <TimedFeedbackBanner
          variant="success"
          message={!errorMessage ? statusMessage : null}
          onDismiss={() => setStatusMessage(null)}
          className="mt-4"
        />

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          <p className="max-w-lg text-xs text-[var(--text-muted)]">
            Notification permissions and schedule settings are stored locally per browser/device so
            your phone and computer can each keep their own reminder schedule.
          </p>

          <button
            type="button"
            disabled={!mounted || testing || permission === "unsupported"}
            onClick={() => void handleSendTest()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)] disabled:opacity-50 btn-tactile"
          >
            <BellRing className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>{testing ? "Sending..." : "Send Test Notification"}</span>
          </button>
        </div>
      </section>

      {/* Progress Share Prompt Preference */}
      <section className="rounded-2xl p-6 washi-card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-serif text-lg font-bold text-[var(--text)]">
                Milestone Share Prompts
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Choose whether BENKYO asks to celebrate and share completed lessons or review decks.
                Current status:{" "}
                <strong className="text-[var(--text)]">
                  {shareSettings.preference === "never" ? "Turned off (Never Share)" : "Active"}
                </strong>
              </p>
            </div>
          </div>

          {shareSettings.preference === "never" ? (
            <button
              type="button"
              onClick={() => {
                resetSharePromptPreference();
                setShareStatusMessage("Milestone share prompts re-enabled.");
              }}
              className="inline-flex min-h-[42px] items-center rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--primary)] hover:border-[var(--primary)]"
            >
              Re-enable Share Prompts
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                disableSharePromptNever();
                setShareStatusMessage("Share prompts turned off.");
              }}
              className="inline-flex min-h-[42px] items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-xs font-semibold text-[var(--text-muted)] hover:border-[var(--primary)] hover:text-[var(--text)]"
            >
              Turn Off Prompts
            </button>
          )}
        </div>

        <TimedFeedbackBanner
          variant="success"
          message={shareStatusMessage}
          onDismiss={() => setShareStatusMessage(null)}
          className="mt-4"
        />
      </section>
    </div>
  );
}
