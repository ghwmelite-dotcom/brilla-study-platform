# P10 · acquisition pilot
Local branch based on acde973. No merge, deploy, production calls or new dependencies. No change to the observation window or payment logic.
Audit: P9 already provides a five-item challenge, daily replay, Scout lookup, first-touch analytics, score PNG and WhatsApp. Calendar pages are SPA routes; no subject pages in the static sitemap. Parent reports require linked accounts. Sponsor checkout already checks eligibility and takes one payment. Keep its capability separate from read-only progress.
Design: chalk #ffffff, ink #0f172a, forest #065f46, sun #facc15, slate #475569. Existing Poppins headings + body sans. Left aligned:
[Exam + subject] → [worked question / reveal] → [five-question practice]
[Question | A–D] → [class, friend or school invitation / print]
[Week vs previous week] → [study suggestion] → [explicit share / revoke]
Prefer the worked question over a generic marketing hero. Lead the parent view with study evidence, not an upsell. No claims of predicted grades.
Gates: default off, browser + Worker flags independent, static HTML and sitemap, anonymous practice and referral continuity, authenticated synthetic reporting, expiry and revocation, no personal identifiers in analytics. Test against local SQLite and blocked-network browsers only.

## Local validation and future staging order
1. Run npm run db:verify, npm run typecheck:api, npm run lint -- --quiet and npm test. Migration 640 is additive. Apply only in an isolated staging database after separate approval. Leave monitor bindings out of staging.
2. Enable P103_REPORTS=true on the isolated Worker only after the table exists. Serve the updated activation allowlist and agricultural sampler before enabling clients. The report is a bearer capability, not a parent identity check. One current link per learner, digest in D1, 24-hour read window, replaces the previous link. Expired snapshots are inaccessible but retained until replaced, revoked or the user is deleted. No scheduled cleanup added.
3. Set VITE_P101_GUIDES=true for static /revision/{exam}-{subject}/ pages, sitemap and public agriculture. VITE_P102_INVITES=true also needs VITE_P95_CHALLENGES=true. VITE_P103_REPORTS=true shows the student control and /family-progress. Leave sponsor checkout unchanged. Never paste report fragments into logs. Verify no-store and anonymous report access, revocation, cache and no analytics on the report route.
4. Check direct Pages routes, canonical metadata and hard reloads before indexing. Verify referral carry-through to the registration modal and activation on synthetic accounts. Track guide_start, question_share and report_created as first browser actions, not messages delivered. No paid conversions inferred from client events.
5. Disable frontend switches first to pause; disable P103_REPORTS to block all existing links. Keep plan decoding compatible. No production release until the observation ends and release approval is given.
