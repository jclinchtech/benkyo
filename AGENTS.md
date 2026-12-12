# AGENTS.md - Repository Instructions for BENKYO Shimatsu

All AI assistants and developers working in this repository must follow these project-specific engineering, security, design, and documentation rules.

---

## 1. Stack & Repository Conventions

- **Package Manager:** Always use `yarn`. Never run `npm install` or `pnpm install`, and never commit `package-lock.json` or `pnpm-lock.yaml`.
- **Framework:** Next.js App Router (`next@latest`, `react@latest`, `react-dom@latest`) with **no `/src` directory**. Keep `app/`, `components/`, `db/`, `lib/`, `tests/`, and `worker/` at the project root.
- **Request Interception:** Use `proxy.ts` with an exported `proxy` function only when route handlers, server components, server actions, or `next.config.ts` redirects are insufficient. **Do not create `middleware.ts`.**
- **TypeScript:** Strict mode (`"strict": true`, no `any`). Validate all external inputs, API payloads, webhooks, and LLM JSON outputs with `zod`.
- **Database & Auth:** Neon Serverless PostgreSQL (`@neondatabase/serverless` + Drizzle ORM) with **Better Auth** tables stored in Neon.
- **Storage & Heavy Workers:** Cloudflare R2 for lesson audio and private signed learner voice recordings; Oracle Cloud VPS Docker worker (`worker/`) for batch TTS, `ffmpeg`, and retention purge jobs.

---

## 2. Security & Privacy Non-Negotiables (Veronica Gates)

1. **Isolate Answer Keys:** Never include `exercise_answer_keys` or expected answers in public lesson RSC props or `GET /api/lessons/*` payloads before a learner submits an attempt.
2. **Server-Side Entitlement & Payment Verification:**
   - Days 1-6 (Module 1) are free; Days 7-60 require a verified entitlement in `user_entitlements`.
   - Never trust client-supplied prices, currency, or payment success flags.
   - Verify Paystack (`x-paystack-signature` HMAC SHA-512) and Flutterwave (`verif-hash`) webhooks on raw request bodies, record event IDs in `webhook_events` for replay protection, re-verify via provider API, and update entitlements atomically inside a DB transaction.
3. **No Hard Account Deletions:** Follow `Account Lifecycle and Deactivation Policy`: transition accounts through `active`, `suspended`, `locked`, `deactivated`, `closed`, `restricted_retention`, `anonymized`, and `purged` (only after retention/legal/dispute checks). Preserve payment ledgers and audit logs.
4. **Voice Recording Privacy:** Upload learner recordings only after explicit microphone permission, using short-lived signed R2 PUT URLs with strict MIME (`audio/webm`, `audio/mp4`, `audio/wav`) and size/duration bounds. Enforce `retention_expires_at` auto-purge.
5. **AI Roleplay Guardrails:** Bound Gemini AI Tutor prompts strictly to unlocked Day 1..N vocabulary/grammar fetched server-side, apply per-user Redis/DB rate limits, and treat learner text/transcripts as untrusted input.
6. **No Secrets in Git or Logs:** Use placeholders in `.env.example` only. Never log tokens, cookies, API keys, or raw learner PII.

---

## 3. UI/UX & Copy Rules (Ben Gates)

- **No Purple Branding:** Do not use purple in JTL / BENKYO brand surfaces unless Sunny explicitly requests it. Use warm washi paper backgrounds, sumi charcoal ink, indigo-slate structure, and vermilion accents.
- **No Em-Dashes (U+2014):** Never use the em-dash character anywhere in UI copy, docs, code comments, or logs. Use ` - ` or restructure the sentence.
- **No Unrequested "Pause Motion" Control:** Keep `prefers-reduced-motion` automatic support and avoid indefinite decorative autoplay, without adding an explicit pause-motion button unless requested.
- **Accessibility & States:** Every screen must implement explicit loading, empty, error, retry, and success states, keyboard-operable exercises, non-mic alternatives for all voice drills, and non-color-only feedback (icons + explanation text).
- **Visual QA:** Verify UI changes at desktop (`1366x900`) and mobile (`390x844`) widths with zero horizontal overflow.

---

## 4. Logging & Quality Gates

- After any meaningful change in this repo, append an entry to [log.md](log.md) using `Africa/Lagos` timestamps and synchronize the Obsidian Vault (`21 - BENKYO Shimatsu` and `01 - Daily Notes`).
- Do not claim work is done until `yarn lint`, `yarn tsc --noEmit`, `yarn test`, and `yarn build` pass after the final edit.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
