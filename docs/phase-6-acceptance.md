# Phase 6 acceptance

Record the build revision, browser version, viewport, outcome and relevant counts for each run. Keep credentials, request URLs, private clip details, account identifiers, filenames, local paths and raw captures out of reports. Use disposable profiles and dedicated folders. Stages B–D remain pending and require owner authorization. Earlier [Phase 5 observations](phase-5-acceptance.md) remain separate.

## Stage A — local automated verification

Repeat the [README checks](../README.md#checks) for each reviewed revision. Local Phase 6A results follow.

- [x] Checked the shared public ID in the ignored development file and examples. Verified authorization and exchange use the correct origin for both registered callbacks. Formatting, lint, type checking and the production build passed. Inspected both bundles for separation of production and synthetic IDs. Checked the runbook shell syntax with Bash.
- [x] Vitest passed 121 tests. Coverage includes development, test mode, missing configuration, wrong origins, local previews, callback cleanup, the exact pageview and blocked requests, PKCE, session lifecycle, inventory, exports, verification and recovery.
- [x] Playwright passed 136 development checks and 146 synthetic production checks across Chromium and Firefox. Privacy and the legal link are reachable before and after authentication. Under the example CSP, mocked production-origin checks cover one fixed request, no extra pageviews during sign-in, preview, export and verification, and none on denial, invalid state, missing code or failed exchange. Blocking collection leaves the workflow usable.
- [x] Local Windows nginx 1.31.11 passed syntax and loopback HTTP/HTTPS checks with adapted ports, both roots mapped to synthetic build output, a disposable certificate and the Windows null device. Checked the fixed HTTP redirect, rejected insecure callback, HTTPS callback shell, security headers, cache policy, MIME types and missing or private paths. No synthetic marker appeared in local nginx log files. Both browsers loaded mocked Twitch thumbnails, iframe and media under CSP. This exercise excludes Linux release switching and infrastructure logs.

## Stage B — production infrastructure verification · pending

Use the [deployment runbook](deployment.md) and [hosting contract](hosting.md). Complete the synthetic probes and inspect logs **before any real login**.

- [ ] Check DNS and every published address, certificate name, expiry, full trust chain, HTTPS and HSTS readiness. Confirm nginx serves only the checkout’s `dist/`, with correct file permissions, no repository exposure and no additional proxy or injected scripts.
- [ ] Check HTTP root redirects only to the clean HTTPS root. HTTP callback must fail without redirect. HTTPS root, index and exact callback must deliver the same HTML with status 200 and `no-store`. Check security headers including CSP and referrer policy on success and errors. Verify immutable fingerprinted assets, icon revalidation and genuine 404s for missing assets, trailing-slash callback, source, environment and Git paths.
- [ ] Send unique dummy code, state, denial and malformed markers. Inspect default hosts, global and per-site access/error logs, early errors, journals, monitoring, forwarded logs, diagnostics and backup policies. Ensure no sensitive request line, query or referrer survives. Stop on leaks or unknown sinks. Confirm the browser can read the original callback and promptly replace it with `/`.
- [ ] Check both existing registrations and actual production IDs. Confirm `https://insights.bamboechop.at/insight` accepts browser preflight from `https://clips.bamboechop.at` and is the only Umami URL in `connect-src`. Inspect a blocked or intercepted request first. After privacy approval, verify one start-page count in a controlled browser visit. Expect only the website ID, fixed hostname and `/` in the unnamed event payload. Inspect headers for no credentials or referrer. Check no script, click, replay, heatmap, identification, error or performance collection. Confirm replay and heatmaps are off in the dashboard.
- [ ] Verify the operator, working legal notice, contact, hosting, actual logging, analytics and retention disclosures. Resolve the [independent review questions](privacy-review.md) and verify processor, rights and deletion arrangements.
- [ ] Run `npm run deploy` in the main checkout. Confirm the expected commit, both production IDs, current HTML and its assets. Verify nginx configuration separately. Allow downtime during the clean build and check the documented recovery procedure.

## Stage C — real Twitch production verification · pending

Use Firefox and Chromium, including installed Chrome and Edge for native saves. Follow [Phase 5](phase-5-acceptance.md) and [recovery](phase-4-acceptance.md) for detailed scenarios.

- [ ] Confirm scope, denial, successful login, expired or invalid state and failed token exchange. Use controlled failures without copying real parameters. Check URL cleanup, access revocation, hourly validation, renewal, expiry warning, 24-hour cutoff, reload, history restore and sign-out.
- [ ] Compare inventory with matching dashboard dates including viewer-created clips, multiple pages and dense windows. Interrupt and retry partial scans. Check games, filters, sorting, selection and review availability.
- [ ] Record only the actual thumbnail and media hostnames including redirects for both formats. Check HTTPS, CSP and CORS. Test on-demand playback, native controls, fullscreen, closing and switching clips, and the narrow-screen external link. Inspect third-party storage before opening, on opening and during playback.
- [ ] Check browser handoff against completed downloads and playable files. Restore browser settings. Exercise real folder permission prompts, collisions, automatic readback and manual verification. Check pause, cancellation, continuation, interruption, restored permissions, missing or mismatched copies and selective retry.
- [ ] Verify zero analytics during callbacks, cleanup and authenticated actions including sign-out. Repeat with analytics blocked. Inspect storage without recording values. Expect only one-use PKCE data during redirect and the three preferences after disposal. Distinguish Twitch and browser-managed history, permissions and caches.

## Stage D — second-broadcaster pilot · pending

The owner’s partner runs this independently after Stage C.

- [ ] Use a clean profile and sign in with her own broadcaster account. Confirm her channel and no previous account state.
- [ ] Compare recent and older dashboard ranges with matching dates, time zone and filters. Include multiple pages. Record counts and any incomplete scans.
- [ ] Search, combine filters, sort and change pages. Select clips across pages, hide some with a filter, then verify the review includes all selections.
- [ ] Request both landscape and portrait. Check ready counts and a missing portrait where available. Distinguish unavailable versions from unresolved lookups.
- [ ] Start in a clean dedicated folder. Cancel partway, record the settled count and continue only remaining files. Confirm completion on disk and verify the folder.
- [ ] Move a few known copies outside the folder tree. Verify the missing count, retry only those copies and verify again. Check final totals and that other files are unchanged.
- [ ] Sign out, check cleanup, restore browser settings and confirm saved files remain. Record expected and observed counts, reproduction steps and discrepancies with private details removed. Mark unavailable scenarios untested.
