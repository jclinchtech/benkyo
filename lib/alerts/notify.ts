import nodemailer from "nodemailer";
import { z } from "zod";
import { getEnv, type ServerEnv } from "@/lib/env";

export type QuotaScope = "ai" | "voice";
export type QuotaThreshold = "80%" | "100%";

export interface ChannelDeliveryResult {
  status: "sent" | "failed" | "skipped_unconfigured";
  recipientCount?: number;
  error?: string;
}

export interface QuotaAlertDispatchResult {
  portal: { status: "active" };
  email: ChannelDeliveryResult;
  sms: ChannelDeliveryResult;
}

const emailSchema = z.string().email();

/** Parse, merge, and deduplicate comma/semicolon-separated alert emails plus optional contact email (max 10). */
export function parseAlertEmailRecipients(
  rawRecipients?: string,
  additionalContactEmail?: string
): string[] {
  const combined = [rawRecipients ?? "", additionalContactEmail ?? ""].filter(Boolean).join(",");
  if (!combined.trim()) return [];

  const unique = new Set<string>();
  for (const part of combined.split(/[,;\s]+/)) {
    const trimmed = part.trim().toLowerCase();
    if (!trimmed) continue;
    const parsed = emailSchema.safeParse(trimmed);
    if (parsed.success) {
      unique.add(parsed.data);
      if (unique.size >= 10) break;
    }
  }
  return Array.from(unique);
}

/** Normalize Nigerian phone numbers into E.164 digits without `+` (e.g. `23480...`) for BulkSMS Nigeria. */
export function normalizeNigerianPhone(rawPhone?: string): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/[^\d]/g, "");
  if (!digits) return null;

  if (digits.startsWith("234") && digits.length === 13) {
    return digits;
  }
  if (digits.startsWith("0") && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  if (/^\d{10,15}$/.test(digits)) {
    return digits;
  }
  return null;
}

function sanitizeDeliveryError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "Unknown delivery error");
  return raw
    .replace(/[\r\n]+/g, " ")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted-email]")
    .replace(/\+?\d[\d\s-]{7,15}\d/g, "[redacted-phone]")
    .slice(0, 180);
}

/** Send an alert email via configured SMTP settings using nodemailer without logging PII/credentials. */
export async function sendSmtpAlert(params: {
  subject: string;
  text: string;
  env?: ServerEnv;
}): Promise<ChannelDeliveryResult> {
  const env = params.env ?? getEnv();
  const recipients = parseAlertEmailRecipients(env.ALERT_EMAILS, env.CONTACT_TO_EMAIL);

  if (
    !env.SMTP_HOST ||
    !env.SMTP_USER ||
    !env.SMTP_PASS ||
    !env.MAIL_FROM_EMAIL ||
    recipients.length === 0
  ) {
    return {
      status: "skipped_unconfigured",
      recipientCount: recipients.length,
      error: "SMTP host, credentials, sender, or recipients not configured",
    };
  }

  try {
    const port = env.SMTP_PORT ?? 465;
    const secure = env.SMTP_SECURE ? env.SMTP_SECURE === "true" : port === 465;

    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

    const fromName = env.MAIL_FROM_NAME?.trim() || "BENKYO Alerts";
    await transporter.sendMail({
      from: `"${fromName.replace(/"/g, "")}" <${env.MAIL_FROM_EMAIL}>`,
      to: recipients.join(", "),
      replyTo: env.CONTACT_REPLY_TO ?? env.MAIL_FROM_EMAIL,
      subject: params.subject,
      text: params.text,
    });

    return {
      status: "sent",
      recipientCount: recipients.length,
    };
  } catch (err) {
    return {
      status: "failed",
      recipientCount: recipients.length,
      error: sanitizeDeliveryError(err),
    };
  }
}

/** Send an alert SMS via BulkSMS Nigeria API v2 without logging API tokens or phone numbers. */
export async function sendBulkSmsAlert(params: {
  message: string;
  env?: ServerEnv;
  fetchImpl?: typeof fetch;
}): Promise<ChannelDeliveryResult> {
  const env = params.env ?? getEnv();
  const recipient = normalizeNigerianPhone(env.ALERT_SMS_PHONE);
  const token = env.BULKSMSNIGERIA_API_TOKEN?.trim();
  const baseUrl = env.BULKSMSNIGERIA_BASE_URL?.trim();
  const senderId = (env.BULKSMSNIGERIA_SENDER_ID?.trim() || "BENKYO").slice(0, 11);

  if (!token || !baseUrl || !recipient) {
    return {
      status: "skipped_unconfigured",
      recipientCount: recipient ? 1 : 0,
      error: "BulkSMS Nigeria token, URL, or ALERT_SMS_PHONE not configured",
    };
  }

  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const endpoint = normalizedBase.endsWith("/sms") ? normalizedBase : `${normalizedBase}/sms`;
  const fetchFn = params.fetchImpl ?? fetch;

  try {
    const response = await fetchFn(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        from: senderId,
        to: recipient,
        body: params.message.slice(0, 300),
        gateway: "direct-refund",
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return {
        status: "failed",
        recipientCount: 1,
        error: `BulkSMS HTTP ${response.status}`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as {
      error?: unknown;
      data?: { status?: string };
    };
    if (data.error) {
      return {
        status: "failed",
        recipientCount: 1,
        error: `BulkSMS API rejected request`,
      };
    }

    return {
      status: "sent",
      recipientCount: 1,
    };
  } catch (err) {
    return {
      status: "failed",
      recipientCount: 1,
      error: sanitizeDeliveryError(err),
    };
  }
}

/** Dispatch multi-channel quota alerts across Portal, SMTP Email, and BulkSMS Nigeria. */
export async function dispatchQuotaAlerts(params: {
  scope: QuotaScope;
  threshold: QuotaThreshold;
  dateKey: string;
  usedCount: number;
  limitCount: number | null;
  pausedUntil: string | null;
  reason: string;
  env?: ServerEnv;
}): Promise<QuotaAlertDispatchResult> {
  const scopeLabel = params.scope === "ai" ? "AI Tutor (Guren)" : "Voice & Japanese Audio";
  const isExhausted = params.threshold === "100%";
  const usageLabel =
    params.limitCount !== null
      ? `${params.usedCount}/${params.limitCount} (${params.threshold})`
      : `${params.threshold} upstream quota trigger`;

  const subject = isExhausted
    ? `[BENKYO URGENT] ${scopeLabel} quota exhausted - feature paused`
    : `[BENKYO WARNING] ${scopeLabel} reached ${params.threshold} daily quota`;

  const text = [
    `BENKYO Quota Monitor Alert`,
    `Feature: ${scopeLabel} (${params.scope})`,
    `Level: ${params.threshold} (${isExhausted ? "PAUSED" : "EARLY WARNING"})`,
    `UTC Date: ${params.dateKey}`,
    `Usage: ${usageLabel}`,
    `Reason: ${params.reason}`,
    params.pausedUntil ? `Paused Until (UTC): ${params.pausedUntil}` : `Status: Feature remains active`,
    ``,
    `Check the Admin Portal (https://benkyoadmin.jclinchtech.com) for live status and alternatives.`,
  ].join("\n");

  const smsMessage = isExhausted
    ? `BENKYO ALERT: ${scopeLabel} reached 100% quota and is paused until ${params.pausedUntil ?? "next window"}. Alternatives remain active.`
    : `BENKYO WARN: ${scopeLabel} reached 80% (${usageLabel}) on ${params.dateKey}. Review admin portal.`;

  const [email, sms] = await Promise.all([
    sendSmtpAlert({ subject, text, env: params.env }),
    sendBulkSmsAlert({ message: smsMessage, env: params.env }),
  ]);

  return {
    portal: { status: "active" },
    email,
    sms,
  };
}
