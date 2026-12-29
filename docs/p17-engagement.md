# Study Minute • isolated release plan

Audit: Dashboard already has Revision, Scout and Mistake Bank. Settings creates expiring Telegram links; chat enforces authenticated subject joins and moderated drafts. The public calendar marks locally. Growth reports distinguish settled purchases from trials. Keep guest mode, 90 stable IDs, existing auth, notification linking, monitor ordering and payment writers unchanged.

Design: forest #006B3F primary, gold #FCD116 focus accent, ink #111827, slate #475569 and paper #FFFFFF via existing semantic utilities. Display headings and body sans. Left-aligned, no motion.
Rejected: [chat][bot][stats][trial] competing tiles.
Chosen: [today’s topic + practise | week progress] / [discuss · bot · channel · link] / [optional challenge and reminders].
On mobile stack actions with 48px controls. Contextual room joins must never auto-send.

1–4: student hub, verified account-only completion, private subject draft, weak area rotation. 5–8: weekly challenge, opt-in nudges, aggregate reporting, mobile and access tests. No deployment. Only synthetic D1 and capture sinks.

## Isolation and gates
Local only: node --experimental-strip-types scripts/p17-local.mjs --browser (Node 24, Chrome). Synthetic users only. Migration 645 is not applied remotely. Both VITE_P17_ENABLED and P17_ENABLED default off. For future staging rehearse 645 first, verify actual Telegram launch parameters, room selection with the real catalog, stale/unlink, mobile sign-in return and admin totals. No real bot token in the harness.

Competition uses a Monday UTC week, one first answer per day, ties share rank. Anonymous score counts only; opting out hides the student's results. Daily display XP is 5 correct or 1 attempted, not financial or race points. The public exercise bank is unsuitable for high-stakes prizes. Practice chooses a recent missed subject every other day, not a diagnostic assessment. Premium prompts are in-app only. No checkout or entitlement changes. Counts overlap across sources and do not imply causality.

Production schedule `*/5 18 * * *` runs behind P17_ENABLED; up to ten claims per invocation, 120 per evening. Only linked students who opt in and have not finished today qualify. Review capacity before eligibility exceeds 120. Uncertain delivery is not retried that day. Disable both flags before reverting the application; retain attempt and reward history.
