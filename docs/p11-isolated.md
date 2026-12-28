# P11 local pilot
Baseline: 479f43e. Reuse AuthModal (email and Google), Revision’s versioned 14-day planner, the subject snapshot and the existing sponsor quote/reservation. No automatic account writes, payments, messages or monitoring changes.

Design: ink #0f172a, paper #ffffff, forest #065f46, pencil #475569, highlight #fcd34d; existing Poppins display and sans body. Left aligned on a narrow phone:
[Subject | score out of questions tried]
[Marked topic lines → first correction]
[14 days of tasks | 16 days of independent work]
[Optional sponsorship | review before checkout]
Use a marked exercise sheet instead of a score gauge: five sample answers cannot establish exam readiness. Keep marks and a free next step visible without a sales gate. Keep the family summary separate from individual answers.

1. Carry a guest class result in the current tab for at most 24 hours; offer review and separate teacher consent before saving a private plan. Do not overwrite another plan silently.
2. Show scored topics and a 30-day study outline, retaining the original tracked fortnight.
3. Bind an optional sponsor invitation to an active private report for the same student. A report alone never authorizes checkout. No automatic redirect. Test only against in-memory D1 and fake checkout.

## Switches and constraints
All new switches default off. P11.1 requires VITE_P111_HANDOFF and VITE_P104_CLASSES, plus the existing class API. P11.2 uses VITE_P112_REPORT. P11.3 requires VITE_P113_FAMILY, VITE_P103_REPORTS, VITE_SPONSOR_CHECKOUT_ENABLED and Worker P113_FAMILY, P103_REPORTS, SPONSOR_CHECKOUT_ENABLED. No new migration beyond the pending stack through 641. Reuse the existing payment provider guards; never enable live checkout to test a pilot.

Tab storage is cleared on discard or save and expired data rejected on read. Claiming a result is browser-local and not proof of identity; the first student must confirm before saving. No cross-device handoff. The family report remains based on actual recorded weekly practice, not an anonymous sample. Each sponsor attachment is bound to the report digest and checked again inside the reservation. Replacing or revoking the report blocks future checkouts but cannot cancel an already opened Paystack transaction. Disable family checkout in the Worker first to pause new reservations.

Local checks: npm test -- src/growth src/components/auth/AuthModal.test.tsx workers/api/__tests__/payment-settlement.test.ts workers/api/__tests__/progressLinks.test.ts workers/api/__tests__/classPractice.test.ts workers/api/__tests__/growth-watch.test.ts workers/api/__tests__/activation.test.ts workers/api/__tests__/revision
