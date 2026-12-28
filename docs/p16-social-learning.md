# P16 release gates

## Production wiring

The Worker entry exports CommunityLive (SQLite migration community-v1) alongside the API.
Apply D1 migration 644 and provision a private brilla-community-production bucket before switching the Worker.
Private study commands are enabled. Public posting is separately gated by TELEGRAM_DAILY_ENABLED,
enabled for @brillaprepchannel only. From 29 December 2026 the 90-day cycle alternates BECE and WASSCE, starting with BECE. Keep zero-based IDs stable for delayed answers. The channel button opens the public web exercise; /start or /study in @BrillaPrepCommunityBot opens the Mini App. The existing five-minute trigger completes both monitors before any optional
16:00 UTC daily claim. Never retry an ambiguous claim automatically.
The isolated rehearsal below describes the pre-integration environment.

Baseline 45d9972: no chat poll starter, simulated attachments, local-only DM and room fallbacks, persisted cross-account state, untied subject rooms, disconnected report button. Reuse JWT, D1 chat, moderation and Studio grants. No production changes, broadcasts, paid entitlement or scheduler calls.

1. Room-scoped hibernating socket sends invalidations only. D1 membership-checked reads and idempotent sends remain authoritative. Test with two clients, denied joins, retry, logout, backfill and media.
2. Catalogue-backed subject directory, explicit join, scoped safety, reporting, DM restrictions. Check all programmes, access revocation, moderation and abuse limits.
3. Brie: opt-in, grounded, clearly identified, no private chat forwarded. Test evidence, uncertainty and refusal.
4. Post-assessment and library links, Studio-scoped verification and expert review. No private marks, paid content or exam answers shared. Require authenticated desktop/mobile and isolated runtime checks before squads or Telegram work.

Design: left-aligned learning thread, existing body and display faces. Paper #ffffff, ink #171717, muted #525252, action #006b46, caution #92400e mapped to existing semantic classes.
[programme / room] [online]
[find a message | saved]
[discussion / cited study material]
[delivery state / retry]
[attach | ask | send]
Prefer an annotated study thread over a new metrics dashboard. Keep the composer and retry actions visible on small screens.

## Local handoff

- Run `node scripts/p16-local.mjs --browser` with project dependencies and Chrome installed (override CHROME_PATH if needed). Synthetic local JWTs, in-memory Miniflare D1/R2/DO, disallowed outbound Worker requests and loopback-only browser requests. The component harness exercises the Worker chat route but not the full application login or real Telegram client.
- 69 synthetic subjects including two named Fractions with distinct programmes. All joined; only the WASSCE fixture carries learning data. This is not a count of live rooms or a production content audit.
- Presence counts connected accounts, not readers. Delivered means at least one other account fetched a message. The pending queue lives only in the open tab. Search returns up to 50 matches. Reviewed examples are the offline model substitute. Files are private downloads with signature checks, not malware scanning.
- Existing study groups are separate from opt-in weekly subject squads. Squad progress counts up to five different questions per participating student after joining, not correctness or XP.
- Existing Telegram account linking, notifications and scheduler stay separate. The study commands require TELEGRAM_STUDY_ENABLED=true in an isolated bot. Channel rehearsal uses a local capture function at 16:00 UTC with a unique daily key. Uncertain deliveries require manual review. No registered cron. Seven public exercises repeat weekly. Study Minute is anonymous; it does not trust Telegram identity or award account credit.
- Before deployment: rehearse 644 against a private staging copy, wire D1, private R2 and CommunityLive export/binding in a staging-only configuration, verify CSP and authenticated full-app QA, revoked access, attachment safety, real AI grounding, separate test bot and private channel delivery plus in-client webview. Keep the production webhook, payment flows and monitoring schedule unchanged. Require green CI and explicit approval before production.
