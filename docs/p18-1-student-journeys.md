# P18.1 student journey checks

## Release gates

Run the existing CI checks with Node 22, locked dependencies and Chrome installed.
After the production-target build, run:

- `node scripts/qa-built-pages.mjs` — intercept requests and serve dist from memory at 360 and 1280 px. Checks login/registration dialogs, reset, terms, privacy, readiness, Study Minute, countdown, pricing, library and home, including focus, overflow and script/style types.
- `node scripts/qa-bundle-recovery.mjs` — serve the built worker over loopback. Intentionally return HTML for modules. Require bounded recovery, rejection of repeated fallback responses and valid offline reuse.
- `node scripts/qa-growth-mobile.mjs` — synthetic ten-question assessment, referral handoff and sponsor preview at 360/390/1280 px. No actual checkout.

## Public monitoring

After merge, GitHub Actions → Public student journeys runs at minute 17 every two hours UTC and on manual dispatch. Check Actions notification preferences for failure alerts. The job has read-only repository access, no application credentials and no deployment step. It uses a fresh browser with worker registration disabled to see edge responses directly. Run locally with `node scripts/qa-built-pages.mjs --public`.

A pass measures public rendering, not authenticated study progress, provider availability, or payment settlement. API requests and third-party requests are intentionally blocked. A single runner cannot establish global CDN health.

## Triage

1. Inspect the failing width, path, status and content type. Repeat the public check and compare with the offline build for the deployed revision.
2. For a module returning HTML, compare the asset referenced by the public HTML with the exact deployment output. Inspect the response with a browser module request, including cache status and age. Check for dashboard cache overrides. Do not purge the whole zone automatically.
3. After Pages deployment confirm the new asset headers and service worker from a fresh profile. Existing browser caches may hold old responses; the worker validates MIME before reuse. Confirm the first scheduled run separately.
4. If necessary revert the Pages change to a known-good bundle and rerun public checks. No D1 migration, Worker API rollout, Telegram change or payment action is required.
