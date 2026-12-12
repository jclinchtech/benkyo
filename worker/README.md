# BENKYO Audio & Retention Container Worker

Runs long-running jobs as a private **Vercel Services** container (`"runtime": "container"`, reachable only via `"app"` binding `"WORKER_URL"` using `WORKER_AUTH_SECRET`) or as standalone CLI tasks:

1. **Batch Gemini / Azure Speech Japanese TTS Generation (`POST /jobs/batch-tts` or `yarn tts:free`):** Generates segmented `ja-JP` dialogue clips per lesson using Gemini TTS (`gemini-3.8-flash-tts`, primary) or optional Azure Speech SSML fallback, hashes source text + voice config (SHA-256), normalizes loudness with `ffmpeg` (`-16 LUFS` mono speech), uploads immutable versioned MP3s to S3/Neon Object Storage, and records `audio_assets` rows in Neon PostgreSQL.
2. **Retention Purge (`POST /jobs/purge-retention` or `yarn purge`, also scheduled daily via Vercel Schedules inside `app`):** Deletes expired learner `speaking_attempts` audio objects from the private bucket when `retention_expires_at < now()` and marks `purged_at` in Neon (failing closed if S3 credentials are absent).
3. **Account Lifecycle Anonymization:** Transitions closed accounts whose `retention_until` and legal/dispute holds have cleared.
