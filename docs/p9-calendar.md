# P9 · Ghana school candidate revision desk
Base 1b2a167. Isolated only. No live binding, marketing event, monitoring schedule, payment or subscription changes.

Audit: MyPlan uses the last day of an optional month. Brie collects month/year. Existing quick readiness, DailyPractice, MistakeBank and the 14-day plan serve different purposes. Keep them; the sample is not evidence of sustained readiness.
1. Versioned Ghana calendar; admin review, HTTPS source and optimistic concurrency. BECE May 5–12 per WAEC. WASSCE April 6 provisional; conflicting June reports mean no end or paper dates inferred.
2. Reuse the referral-preserving free quiz. Four public routes; no fabricated dates.
3. Authenticated per-student topic evidence and streaks. Show coverage alongside accuracy, suppress thin scores.
4. Compute a phase and task from days, missed topics and selected subjects. Never overwrite a student's existing plan.

Design: ink #0f172a, chalk #ffffff, forest #065f46, ochre #facc15 and slate #475569 via existing utilities. Brilla display headings and body font. Replace a generic metric grid with a classroom timetable:
[Exam and date | source] → [Today's task] → [subject | paper | date].
Left-align the timetable, stack on phones, keep the homepage centred. Emphasise the next task over time pressure. No motion or invented urgency.
Gates: deterministic date, access, evidence and revision tests, disposable SQLite, local mobile/desktop QA, build and static checks. No rollout.
