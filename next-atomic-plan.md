# Next phase - safe verification with UI preserved

Updated: 2026-12-08 Africa/Lagos. This checkpoint supersedes conflicting historical proposals below. Sunny explicitly instructed that the new UI must not be changed.

## Current baseline

The approved UI uses BENKYO's ink, warm paper, indigo and vermilion palette, the selected sun mark, a concise Lanklub-inspired landing, separate public and learner navigation, a desktop sidebar, compact mobile menu, and a focused lesson screen. Preserve existing implementation and appearance, including content and imagery, unless Sunny explicitly authorizes a UI change. No UI change is authorized by this document.

The latest code verification reported 39 passing tests, TypeScript and lint passing, and a successful separate production build with a Neon Auth dynamic-rendering warning. Sampled landing and lesson views had no horizontal overflow at approximately 388 px and 1365 px, not the exact required viewport sizes. Signed-out dashboard/admin and mobile onboarding/auth were sampled; authenticated learner/admin screens and complete route coverage remain unverified. Recheck actual files and environment; the workspace reported no Git repository.

## Next atomic step

Determine, using read-only configuration and environment evidence, whether a truly isolated local or staging test environment is available. Do not print credentials. Document whether guest lesson analytics, authentication and database writes are confined to disposable test data. Do not create or elevate accounts, apply migrations, change live data or providers, or modify the approved UI. If isolation cannot be established, report the specific blocker and proceed only with safe read-only work.

## Subsequent sequence

1. Investigate the prior guest-lesson preview analytics requests with authorized read-only evidence. Test events may have entered the configured database; do not infer the destination or delete records without approval.
2. Inventory current routes, interaction states and incomplete work. Distinguish verified behavior from historical plans and past claims. Earlier guest preview, voice, analytics, FSRS and billing objectives require separate scope and verification; the current UI-only scope does not authorize backend implementation.
3. In a verified isolated environment, exercise the existing flows and inspect signed-in learner/admin views using an already authorized safe test identity. If no such identity exists, record the missing coverage instead of signing up or promoting a user.
4. Capture and inspect desktop 1366 x 900 and mobile 390 x 844 screens; check keyboard operation, menus, errors, empty/loading/success states, non-microphone paths and overflow. Record defects without changing the approved UI.
5. If Sunny later authorizes code changes, execute the appropriate focused tests and full yarn test, yarn tsc --noEmit, yarn lint and yarn build gates, with the dev server stopped for the build. Repeat relevant visual checks and report any remaining gaps.

## Earlier plan archive

The following is historical background, not authorization to change the UI or undertake additional backend implementation.
BENKYO Shimatsu review and redesign:
Review BENKYO Shimatsu for bugs, architectural and planning issues, and opportunities to improve the product. Develop a visual direction informed by Sunny's recent projects and plan a separate landing experience and learner app.
In scope
Analyze the current project and its plans, with evidence and prioritized suggestions.
Deliver the review, fixes, and redesign as one comprehensive upgrade across the product, with dependencies and verification planned in a sensible order.
Include working voice recording and pronunciation assessment, a non-microphone alternative, explicit consent, secure handling, and retention safeguards.
Implement a verified FSRS scheduler and plan a safe transition for existing review progress. Preserve existing records and due dates where practical; test any state conversion and do not present heuristic fields as proven FSRS memory states.
Let guests try pronunciation assessment in Days 1 and 2 without retaining their audio for later playback. Design and verify processing, provider handling, and deletion behavior to uphold this choice.
Plan improvements to the interface and visual style.
Begin the visual redesign with a concept for Sunny to review, then implement against the chosen direction.
Use recent project concepts as references: EasyEasy Growth Studio for editorial hierarchy and a clear journey; ZebraWallet Daylight for an outcome-led headline, a prominent action, and a tangible product example. Adapt these qualities to BENKYO's washi, ink, and vermilion identity. These are visual references, not approved BENKYO designs.
Provide a public landing page and a distinct learner app experience on the same site.
Make trying a free lesson the main action on the public landing page, so visitors can experience the teaching before deciding whether to create an account.
After the free lesson, offer account creation to save and continue. Visitors may decline; when they do create an account, carry their lesson progress forward.
Keep guest lesson progress on the same device before sign-up; transfer eligible progress into the account after sign-up. Cross-device recovery before sign-up is not required. Browser data can be cleared, so avoid promising guaranteed recovery.
After a preview visitor signs up, complete onboarding first, preserve their preview progress, then return them to learning.
When placement recommends a different day, show the recommendation and let the learner choose it or continue from their preview. Preserve progress either way and explain any access requirements.
Guests may access the first two lessons without signing up. The rest of the free programme requires an account; paid access rules remain subject to the existing billing policy.
Guests can use Kana and practice material linked to Days 1 and 2; broader learning tools require an account.
Allow guests to try the AI tutor during the first two lessons with a small server-enforced allowance and a clear prompt to sign up when it is used.
Show funnel analytics in the BENKYO admin dashboard: visitors who use free lessons, signups after a preview, learning after preview signup, and direct signups without a preview.
Open questions
None identified at present. Provider configuration, service costs and current deployment state must be verified before release.
Preliminary findings
The current public and learner pages share a header and navigation, so the intended separation needs distinct layouts and entry points.
The Paystack webhook records events before provider verification; a failed verification or later error can make retries appear to be duplicates. The code also acknowledges an event when the database URL is absent. Check the other provider and reproduce failure paths before treating billing as ready.
The lesson microphone control appears to toggle interface state without recording audio. Voice claims and launch readiness need validation against working behavior.
The review algorithm is described in code as FSRS-inspired. Confirm what the product promises and validate scheduling before calling it FSRS.
These are initial source-review findings, not live-service test results.
The current lesson route accepts a visitor without a session, while the lesson progress API requires sign-in. Guest progress and the transition into an account need a deliberate design.
Current access checks follow payment rules, so guests can reach more than two days. Enforce the guest boundary on the server across lesson and related endpoints, independently of the paywall setting.
Existing onboarding telemetry does not identify a preview-to-signup funnel. Measure starts, completions, new signups and subsequent learning with clear event definitions; distinguish returning sign-ins and unattributed signups. Attribution can be incomplete across devices or cleared storage.
The existing AI rate limiter can fall back to per-process counters; investigate shared limits and failure behavior before relying on it to control anonymous usage or cost.
Additional source-review findings
Payment integrity: Both provider webhooks record events before verification and acknowledge duplicates; checkout also reuses client-provided idempotency keys without checking transaction ownership, product and provider. Reproduce and correct the failure paths before relying on billing. Sources: app/api/webhooks/, app/api/billing/checkout/route.ts.
Guest content: Kana items have an introduction day, and review vocabulary links to lessons, but current guest output can include later material. Filter database and fallback content before sending it to a guest. Sources: db/schema.ts, app/kana/page.tsx, db/queries.ts.
AI limits and quality: The current anonymous limit trusts a forwarded IP and can fall back to process-local counters, despite the security plan's fail-closed requirement. Tutor output is structurally validated but the language boundary is prompt-based; conversation continuity needs validation. Sources: lib/rate-limit.ts, app/api/roleplay/turns/route.ts, security.md.
Readiness and claims: Voice, the audio worker, retention purge, end-to-end tests, accessibility and security reviews, and deployment provisioning remain open in todo.md. The scheduler describes itself as FSRS-inspired while the product plan calls it FSRS. Verify each claim against working behavior.
Operational state: Git reports the current project directory is not a repository. Establish the real source-control and deployment state before planning changes that depend on it.
These findings are based on source inspection. Live payment, provider, database, accessibility and visual behavior have not been verified.
Proposed technical approach
Use one site with separate public and learner layouts. The landing page leads into a guest lesson; server-side access checks constrain lesson content, Kana, review, voice and AI to the agreed preview. Store guest progress on the device and validate an idempotent transfer after sign-up; do not treat client-submitted activity as verified mastery.
Record minimal funnel events with clear definitions, separate new signups from returning sign-ins and unattributed cases, and restrict reporting to authorized admins. Establish privacy, retention and consent treatment before release. Guest audio must not be retained; verify the provider's behavior as well as BENKYO's.
Evidence of success
The guest journey works through onboarding and preserves progress; Days 3 and later and unrelated material are protected on the server. Admin funnel counts reconcile against test journeys. Voice provides feedback or a clear fallback without retaining guest audio. Payment verification and retries grant the correct entitlement once. Accessibility, security and mobile/desktop visual checks cover the changed experiences; lint, typecheck, tests and build pass. Live-service checks remain dependent on configured accounts and credentials.
Implementation breakdown in progress
Establish the baseline and safety gates. Identify the real source-control state and environment, review existing changes and test status, and reproduce critical payment and access failures without using production data. Verification: documented baseline and targeted failure-path checks.
Design the experiences. Produce the landing and learner-app concept for review, map the guest-to-onboarding journey and define accessible states. Verification: approved direction and desktop/mobile designs.
Build the learning journey. Enforce the two-day guest boundary across all relevant surfaces, transfer same-device progress, and preserve learner choice during onboarding. Verification: guest, account and entitlement journeys, including reloads and interrupted signups.
Complete voice, tutor and learning reliability. Deliver recording and assessment with consent and guest audio privacy, bound anonymous AI use, implement FSRS and validate curriculum and feature claims. Check available review history and runtime compatibility before choosing a migration. Verification: privacy, rate limits, unavailable-provider behavior, FSRS reference cases and preservation of existing cards.
Harden billing and add admin analytics. Verify transaction ownership, retry-safe payment settlement and the signup funnel. Verification: payment sandbox and simulated failure tests; reconcile analytics against known test journeys.
Complete product-wide design and release checks. Apply the chosen visual system, audit accessibility and security, and run the repository's lint, typecheck, tests, build and desktop/mobile visual gates. Report any unavailable provider or environment checks as blockers.
This is one comprehensive upgrade. The order is a working proposal, not a claim that implementation has started.
The [ts-fsrs project](https://github.com/open-spaced-repetition/ts-fsrs) is a candidate for evaluation. Its [current guide](https://open-spaced-repetition.github.io/ts-fsrs/guide/quick-start) specifies Node.js 24 or later; check actual hosting compatibility, dependency security and migration data before selecting a version.