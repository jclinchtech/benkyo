# BENKYO Shimatsu - Security, Privacy & Veronica Review Model

## 1. Data Classification

| Data Category | Classification | Storage & Access Controls |
| :--- | :--- | :--- |
| Public curriculum (Days 1-6 metadata, public audio) | **Public** | Cached R2 CDN + public read endpoints; zero PII |
| Paid curriculum (Days 7-60 lessons, dialogues) | **Entitlement-Gated** | Server-checked `user_entitlements` on every RSC/API load |
| Exercise answer keys (`exercise_answer_keys`) | **Confidential (Server-Only)** | Never queried or serialized into lesson view payloads; accessed only inside `POST /api/exercises/submit` |
| Learner auth, progress, FSRS, Q&A | **Personal (PII)** | Authenticated `userId` ownership check on every query; session cookies `HttpOnly`, `Secure`, `SameSite=Lax` |
| Learner voice recordings (`speaking_attempts`) | **Sensitive Biometric/Voice PII** | Private R2 bucket, signed short-lived URLs, 30-day auto-purge (`retention_expires_at`), never used for model training |
| Payment ledgers & webhook logs | **Financial / Audit** | Immutable append-only records; server-computed prices; HMAC/hash verification; admin-only reconciliation views |

---

## 2. Trust Boundaries & Veronica Checklist

1. **Client vs. Server Boundary:**
   - All Zod input validation, entitlement checks (`dayNumber <= 6 || hasActiveEntitlement`), exercise grading, and payment calculations occur strictly on the server.
   - `exercise_answer_keys` is physically separated from `exercises` so ORM queries on `exercises` cannot accidentally leak canonical answers.
2. **Authentication & RBAC (`Better Auth`):**
   - Roles: `learner` (default), `content_author`, `admin`.
   - Every `/api/admin/*` and `/admin/*` route verifies `session.user.role` server-side and logs mutations to `audit_logs`.
   - Account checks fail closed: `suspended`, `locked`, `deactivated`, or `closed` accounts cannot authenticate or access paid endpoints; active sessions are revoked immediately on status change.
3. **Payment Security (Paystack & Flutterwave):**
   - **Never trust frontend amounts or redirect status.**
   - Checkout reads price from `products` in Neon.
   - Paystack webhooks verify `x-paystack-signature` using `crypto.timingSafeEqual` against HMAC SHA-512 of the **raw** body.
   - Flutterwave webhooks verify `verif-hash` using `crypto.timingSafeEqual` against `FLUTTERWAVE_WEBHOOK_HASH`.
   - `webhook_events` enforces a unique constraint on `(provider, provider_event_id)` for replay protection.
   - Both webhook and callback verification re-query the provider's transaction-verify endpoint before unlocking `user_entitlements`.
4. **Voice Upload & Storage Safety:**
   - Signed R2 PUT URLs expire in 120 seconds, restrict key prefix to `recordings/{userId}/`, and enforce allowed MIME types (`audio/webm`, `audio/mp4`, `audio/wav`) and max size (`5 MB`).
   - Microphone recording only begins on explicit user click; never auto-record.
5. **AI Roleplay Tutor Safety:**
   - Learner input is treated as untrusted data, length-capped (`<= 300` chars), and wrapped in explicit delimiter tags inside Gemini prompts.
   - The tutor receives no tools, no DB write access, and no system secrets.
   - Outputs are validated against a strict Zod JSON schema before rendering; invalid outputs trigger safe deterministic fallback prompts.
   - Per-user rate limiting in Upstash Redis caps burst requests and daily AI/speech minutes to prevent quota abuse.
6. **Security Headers & CSRF:**
   - Configure CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and strict origin checks on state-changing routes.

---

## 3. Account Lifecycle & Retention Policy (No Hard Deletes)

Per Sunny's `Account Lifecycle and Deactivation Policy`, accounts are **never hard-deleted** via `DELETE FROM users`:

- Supported lifecycle states: `active` -> `suspended` / `locked` / `deactivated` -> `closed` -> `restricted_retention` -> `anonymized` -> `purged`.
- On user closure request (`deactivated`):
  - Immediately revoke all Better Auth sessions and OAuth tokens.
  - Hide public Q&A attribution or display `"Former Learner"`, pause all study emails/reminders, and delete/purge unpinned raw `speaking_attempts` R2 audio objects within 24 hours.
  - Retain `payment_transactions`, `user_entitlements`, `webhook_events`, and `audit_logs` under `restricted_retention` for statutory financial/dispute/fraud windows before automated anonymization.

---

## 4. Abuse & Failure Modes (Fail-Closed Rules)

- **Provider Down (Azure Speech / Gemini):** Fallback gracefully to deterministic scripted Q&A + text-input mode; never unlock mastery or grant passes on failed verification.
- **Webhook Signature Mismatch or Missing Secret:** Return HTTP `401` and log security event (without logging raw signature secrets).
- **Rate Limit Backend Unreachable:** High-cost AI/voice routes fail closed with HTTP `503` retry-after rather than allowing unbounded API spend.
