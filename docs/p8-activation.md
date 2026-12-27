# P8 — isolated release candidate
Base 95bae78. No external sends, live database operations, scheduled jobs, pricing or billing changes.

Audit and scope:
1. Extend the 30-day browser report, not the fixed seven-day watch. Measure first interaction, quiz and signup steps, compare entry/device groups, exact UTC return days and settled conversions. Suspected automation and touch size are hints, never identity. No user agents, URLs, typed values or answers in events.
2. Preserve /readiness and old ten-answer plans. Offer five questions, one per topic, on the home route. Review before signup, optional save only.
3. Reuse attempt snapshots, streaks, exam countdowns, daily practice and adaptive draws. Show weekly progress and outstanding errors; never move a historical answer into another subject.
4. Keep access and checkout server-owned. Offer pricing after progress is saved or a feature is unavailable. Always offer a free exit.

Design review: keep Brilla display/body fonts, ink #0f172a, paper #ffffff, forest #065f46, gold #facc15 and violet #6d28d9 via theme utilities. Replace the animated sales headline with an exam desk: [Exam | Subject | Start] stacked on phones. Left-align labels and review prompts. One primary action per step; no automatic purchase dialog over feedback.
## Local evidence
- npm.cmd test -- guidance adaptive practice-session practice-draw ExamModePractice counselorBrieWizard readiness myPlan p7 activation.test revision.test payment-settlement usage-limits freemiumConfig subject-catalog activationUi essay TakePaper — 192 passed in 31 files. Includes synthetic SQLite migration 638, attribution, retention, revision selection, five/ten-answer plans, reminders and free exits. Not the full CI suite.
- API typecheck, quiet lint, staging-target build and bundle budgets passed. No staging deployment.
- Built homepage with mocked network at 390 and 1440 px: BECE English five-question review, referral preservation and events passed.
- Analytics counts first actions per browser window (30-day attribution), not unique people. Signup submission tracks the manual form; no claim of causality or conversion lift. Reminders require calendar import. Topic suggestions are rules-based.

## Before release
Rehearse 638 against an isolated staging copy, then test student and admin permissions, saved plans, corrections after refresh, limit transitions and essay self-review on authenticated phone and desktop. Require clean CI and a separate release decision. Do not change monitoring schedules, prices, subscription state or payment processing.
