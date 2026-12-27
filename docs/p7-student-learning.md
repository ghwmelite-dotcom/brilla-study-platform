# Student learning P7.1–P7.4 — isolated validation

Base: ad640ea. No new migrations, scheduled jobs, telemetry or subscription writes. Requires migration 637. No staging or production deployment. Do not copy the private P6.19 package into Git.

## What changed

1. Reconcile the offline release inputs as data, without running their SQL. Run `node scripts/academic/p7-check.mjs <path-to-p619-prepare.sql>`. Expected: 69 active subjects, 613 topics, 10,442 rows, 10,368 linked, 10,214 distinct subject/stem pairs. Presence, MC option/key compatibility and explanation coverage do not certify academic correctness.
2. Keep the public foundation check and optional saved 14-day plan separate from Brie's authenticated nine-item check. Balance exposure across eligible topics before matching adaptive difficulty. Exclude used stems, retain existing session and retry guards. Empty banks should not create new zero-score sessions.
3. Dashboard and My Plan use the same goal and daily actions. Each subject gets a rolling suggestion of up to 15 items per UTC day, at most five per topic, mixing weak, unseen and review areas when available. Two minutes per question is a planning assumption. Saved answers, including diagnostic answers, count; opening a link does not. Adaptive draws retain spaced review and existing subject/usage restrictions. No plan is written on page load.
4. Weighted diagnostic and recent accuracy are different measures. At nine distinct items the provisional indicator uses accuracy. Count only the latest response per question ID within 180 days, up to ten per topic, attached to the attempt-time subject/topic. A reclassified question never moves its old grade. Trends compare the latest five against the preceding five in percentage points; no exam outcome is predicted.

## Verification

Use Node 24, locked dependencies and LF fixtures. Run `npm test -- guidance adaptive practice-session practice-draw ExamModePractice counselorBrieWizard readiness myPlan p7`, `npm run typecheck:api`, lint, and build with the staging target and API origin in config/deployments.json. Tests exercise synthetic in-memory SQLite, mocked authenticated routes and React DOM. No live credentials required.

Before release, exercise a real isolated student session on mobile and desktop: set a goal, complete or resume a check, open today's drill, save, return to the same goal, retry, switch goals, and refresh. Check the limits on a free test account. Do not test with live payments or modify monitoring.
