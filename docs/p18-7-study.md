# P18.7 — student study dashboard

1. Audit: Dashboard had an account-local browser target and a weak-topic link. ExamDesk, NextStudy, Counselor, Preview and ActivationReport already exist. Reuse them; do not treat usage limits as personal targets or add another campaign.
2. An explicit 5/10 selection syncs across devices. Old device settings remain local until selected. Version conflicts show the server choice; offline changes require explicit retry.
3. Today’s mission links to the question draw with subject, topic, level and count. No history: choose a subject.
4. Practice accuracy uses the latest answer per distinct snapshot question over 180 days. Show scores from five questions; no grade forecasts.
5. Review spacing and difficulty adapt to topic results, restricted by available questions and access.
6. Brie receives a topic suggestion via navigation. The learner initiates the conversation separately.
7. Weekly comparison uses two adjacent seven-day periods including today (Ghana time). Count the last answer per question per day.
8. Free-plan coaching preview after five distinct answers. Same-day dismissal; VITE_P187_PREVIEWS=false disables at build time.
9. Admin reporting uses existing aggregate events. Rates below ten eligible observations are suppressed. Overlapping cohorts do not establish attribution.

## Rehearsal
Use Node 24, Chrome and a clean ignored .cache/p187 folder. Run node scripts/p16-stage.mjs with init, seed and deploy in that order, passing --pulse each time. Run node scripts/p187-remote.mjs then node scripts/p187-browser.mjs against dist. The latter accepts an immutable Pages preview URL. Only synthetic staging credentials and rows are used; free status is simulated. No scheduled tasks, billing, messages or AI calls. Remove only this temporary Worker and matching D1 after verification.

## Release
Require green CI and staging. Confirm production through 647, apply only 648_student_daily_goals.sql before serving the new Worker. The Pages client falls back to local goals and standard practice without these endpoints. If recovery is needed revert Pages and Worker to prior versions, retaining the additive table and saved goals. Do not alter monitoring, plans or payment records.
