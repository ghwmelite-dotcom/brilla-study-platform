# P10.4–6 • local pilot on 72d1b5a
Audit: TeacherDashboard already creates formal assessments and owns classes. Keep revision codes independent of class membership, grades, credits and payment. Reuse the dated public sampler and server grading. No student names, individual grades, phone numbers or assignment codes in growth telemetry. Teacher sees participation and topic gaps only after five submissions. Allow practice without submission. No contact import or automatic sharing.
Dashboard already has ExamDesk, revision and MistakeBank. One dismissible inline next step, reuse those routes; no notifications, emails, cron or billing changes. Admin growth and activation already report nested funnel and D1/7/30 retention. Complement with explicit denominators, settled channel revenue, repeat purchasing, sponsored purchases, Scout attribution and thresholded school/subject demand.
Design: chalk #ffffff, ink #0f172a, forest #065f46, sun #facc15, slate #475569. Existing Poppins and sans. Left aligned, register-style rows instead of a second card grid:
[Exam | subject | optional class] → [code + dated exercise] → [topic gaps + follow-up]
[One recommended task | not today]
[Cohort rates] → [settlements by first touch] → [demand]
Gates: local SQLite replay, synthetic role tests, blocked-network desktop/mobile, flag-off build. Do not merge, publish or apply remotely.

## Pilot switches
All default off. Pair each Worker flag with the equivalent VITE_ prefixed frontend flag, literal true. No new credentials.
- P104_CLASSES: depends on migration 641 after the pending 640. Class practice uses public sample questions, not a secure exam. Signed-in students explicitly submit once. A guest can retry with the same code after registration. Class labels are organisational only. Follow-ups alternate two complementary sets; the question bank is not expanded. Active codes are shown first. Expiry stops new submissions, not historical reporting.
- P105_RETURN: reuses revision and access reads. A recent submitted paper takes priority over absence, then plan status and topic retry. Dismissal is per account per UTC day on this device. Brie requires an explicit click in the counselor screen.
- P106_INSIGHTS: admin-only reads. New students gaining paid access includes sponsored grants, not necessarily personal purchases. Scout attribution uses current tier. Renewal counts same-plan extensions by the next settlement through seven days after recorded expiry (not an access grace period); unknown expiry excluded. Demand counts unique practising students, not searches. Threshold five. No new telemetry jobs.

Rollback path for a future pilot: disable frontend switches, then Worker switches. Keep tables intact. Check pending branch dependencies and migration numbers before any staging deployment.
