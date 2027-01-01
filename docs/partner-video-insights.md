# Weekly partner alerts and video results

Goal: help active affiliates choose what to share next using first paid subscriptions. No commission, settlement, payout, agreement or automated posting changes.

- A dated weekly edition and each year-round video get stable IDs. Caption and QR use the same allowlisted ID. The public redirect creates a random one-time visit reference. Only registration with the same affiliate within seven days can claim it. Changing codes never transfers video credit.
- Report visits, attributed registrations and successful, settled, unrefunded first payments. Rank by paying customers. Offline codes and earlier untagged links stay outside the video ranking. Aggregate reporting only for staff, own totals only for partners.
- Monday at 06:00 Accra. Exclude unverified, inactive and demo accounts. A generated referral profile alone does not establish partner participation. One notice per account per edition. Use the existing scheduler and keep access independent of notification preferences.
- Release gates include synthetic D1 records, redirect preservation, both registration paths, ownership checks, Monday retries and MP4 QR decoding. No production test recipients or test payments.

## Delivery and controls

Use the existing five-minute production tick on Mondays from 06:00 UTC. Check the five weekly audio sources before inserting the edition, notifications and delivery history in a single D1 batch. Deferred editions retry on the next tick that Monday. Videos are rendered on demand in a supported browser. The alert links to /affiliate?studio=weekly.

The additional email switch starts off. It requires the existing referral email consent and a separate Monday preference. Recheck account state, consent and suppression immediately before delivery. Eight recipients per tick, four attempts per recipient at fifteen-minute intervals, same provider idempotency key on retries. Provider acceptance is distinct from inbox delivery. Turning off Monday alerts clears the email switch. No backfill of old editions.

Weekly IDs contain the Monday of the edition, shared by QR and caption. Raw visits include repeat visits and previews, so do not use them as unique viewers. Rate-limited traffic keeps the normal affiliate code but receives no video receipt. The visitor must complete signup in the same referral flow within seven days. Only new exports with a tagged URL can be attributed. All-time untagged totals include code-only and historical referrals. Admin reporting lives in Partner Desk. Personal results live in Marketing studio.

## Release sequence

Keep the live API Telegram changes. Apply migration 657, ship the API and website in the same release window, then verify the live redirect and readiness sources. Preserve the tables on rollback. Test using the local synthetic account harness and the companion Studio offline scanners. Never send test campaigns to actual users.
