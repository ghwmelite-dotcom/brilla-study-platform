# BrillaPrep growth pilot — local release gates

## Seven-day production observation

26 December 2026 13:20 UTC to 2 January 2027 13:20 UTC, end exclusive.
The existing production five-minute trigger runs the independent growth and payment checks.
Growth reads aggregate D1 data, snapshots hourly to PAYMENT_WATCH key growth:20261226:v1
(30-day TTL after last write) and sends seven reports to the configured admin only.
Day seven includes the preceding week's baseline. Readiness tracking began on launch day;
earlier missing visits are not evidence of falling traffic. Conversions are observed within
each period, not lifetime rates. Returning students practiced on multiple UTC dates.
No D1 writes or Paystack calls. A failed report retries with its day key; one missed
report can catch up per tick until 3 January 13:20 UTC, without extending measurement.
Verify the KV through timestamp and delivered count (provider acceptance, not inbox proof).
Do not invoke cleanup or reconciliation to test this schedule.

## Original launch gates

1. Admin Analytics: rolling 30-day first-touch cohort, nested stages and separate operating totals. Count one browser per random ID, not people. No raw URLs, emails or referrer codes in telemetry. Client events are directional, never financial evidence.
2. Public 10-item sample, not a predicted exam grade. Give feedback before signup. Save only on explicit student action; never grant XP.
3. Counselor Brie: rule-based weakest-first fortnight; self-reported daily progress persists per account. Retaking replaces the plan after confirmation.
4. Parent pays once, no parent login. Off by default. Only existing verified settlement can grant access.

Design: Inter / Poppins. primary #006B3F, primary-dark #004D2C, primary-50 #E6F5EF, admin-bg #0f172a, admin-border #334155, admin-glow #06b6d4.
Prefer [stage | proportional bar | count] over equal KPI tiles that obscure losses.
Mobile [question / choices / next] and [today / days] over a squeezed two-column calendar. Use visible labels, keyboard focus and native controls.

Before release: review item difficulty, privacy/retention and payment policy; test staging with isolated provider keys and webhook including cancellation, retry and settlement. No production rollout in this change.

Apply 636_growth_engine.sql only to a disposable database first. For isolated checkout tests set SPONSOR_CHECKOUT_ENABLED=true on the test Worker and VITE_SPONSOR_CHECKOUT_ENABLED=true at test build time. Use an HTTPS APP_URL and test keys only. Leave both flags unset elsewhere. Disabling issuance must never disable webhook handling of pending charges.

Public /readiness offers foundation samples, not full syllabus or grade predictions. BECE: Mathematics, Integrated Science and English Language. WASSCE: those three plus Biology, Chemistry and Physics. NSMQ and A-Level: Mathematics, Biology, Chemistry and Physics. IGCSE: those four plus English Language. Some exams share sample questions.

The browser stores the pending result locally for up to 24 hours of eligibility. On the dashboard the student confirms before storing it on their account. Admin Analytics uses a fixed rolling window independent of the older charts. Channel attribution requires registration on the same browser. Revenue is gross GHS on successful, settled student SUB_ rows excluding test markers. Repeat means more than one qualifying purchase, not recurring billing.

Run node scripts/qa-growth-mobile.mjs for an isolated guest and sponsorship preview smoke test. External requests are blocked. Before any shared staging deploy, verify the complete D1 ledger rather than just the latest migration number. Sponsorship requires test-mode credentials outside production. Never substitute a production credential for staging.

## Phase 5 checkpoint

Actual delivery gate: use a dedicated Paystack test integration with no competing traffic. Run `.\scripts\qa-growth-sandbox.ps1 -Delivery` with the checksum-pinned Windows cloudflared binary in TEMP/brilla-hook-*/cloudflared.exe. Save only the temporary TEST webhook URL before opening checkout. Never change Live mode. Restore the previous test setting immediately afterwards, including on failure. This mode requires a matching signed test-mode charge, independent provider verification and D1 webhook-source settlement before replay. The temporary receiver is public but only forwards matching events to the disposable Worker; no application or production database is exposed.

Run `node scripts/qa-growth-isolated.mjs` from the repository root. This runs the actual API in a disposable Miniflare instance with local D1, structural schema and 636, synthetic tier rows, captured verification mail and simulated Paystack. No remote database bindings, migrations, mail delivery or cron.

For provider QA run `.\scripts\qa-growth-sandbox.ps1` from PowerShell. Enter only a Paystack test secret at the masked prompt. Open the returned checkout on the same machine, use only test details and wait for terminal confirmation. Only initialization and verification of the generated GHS 50 test reference can reach Paystack. A loopback return is informational. This verifies the authenticated callback against test-mode provider state; signed webhook replay is local only. Real webhook delivery to an isolated public endpoint is a separate release gate.

- Local Chrome widths 360, 390 and 1280: English Language assessment through registration role selection with referral preserved; parent preview with simulated API. No account created.
- SQLite / Worker: signed student plan updates including cross-account denial and stale version rejection; growth counts with pending, refunded, one-off test and repeat payment fixtures. Simulated initialization and verified-settlement inputs only.
- Shared staging read-only preflight: 283 recorded, 524 local, 241 pending including 636. No 368–634 ledger entries. Do not infer missing schema from missing ledger entries or blindly replay the backlog. Staging has no Paystack secret binding.
- Next gate: isolated non-production database with validated schema and synthetic accounts; staging-only Worker with no cron and verified test credentials; preview pointing only at that Worker. Confirm real signup, persisted plan after reload, first practice, trial, test MoMo checkout, verified webhook deduplication, expiry, failure/retry and report counts before release. Keep individual renewal manual.
