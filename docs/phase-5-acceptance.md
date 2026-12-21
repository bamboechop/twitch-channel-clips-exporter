# Phase 5 release candidate acceptance

Use the reviewed commit locally with the registered development callback. Record browser and version, viewport, outcome, approximate timings and counts. Use disposable profiles and dedicated folders with no other writers. Keep credentials, account names, callback parameters, signed URLs, paths, real screenshots, network captures and clip details out of reports.

## What automation establishes

| Evidence                                            | Coverage                                                                                                | Limit                                       |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| Vitest and synthetic Twitch responses in Playwright | Session, inventory, export, recovery, storage, drawers, focus and layout                                | No Twitch account or live media             |
| Simulated filesystem                                | Picker cancellation, write failures, access restoration, stopped checks, missing and renamed files      | No native permission or disk-full prompts   |
| Browser-managed filesystem                          | Chromium origin-private storage behind a stub picker, collision handling, writes and automatic readback | No OS folder selected                       |
| Local HTTPS example                                 | Built assets, callback, response headers, cache behavior, mock Twitch flows and missing files           | No production host, CDN or real certificate |

The local 300-file Chromium exercise used synthetic 1 MiB payloads, a stub picker and browser-managed storage. The run used 30 initial lookups, stopped at 72 saves and continued the remaining 228. All 300 files verified with a peak of one simultaneous media request. After forced garbage collection the JavaScript heap measured about 7.6 MiB before transfer, 9.2 MiB after verification and 6.2 MiB after sign-out. The longest observed interval on a 100 ms timer was about 110 ms. This single local observation excludes native buffers, disk cache and browser-process memory. The app buffers and hashes one video at a time. Browser handoffs can retain up to four object URLs during the short release window. Memory and throughput with large real videos need human observation.

The layout matrix covers 320 × 568, 390 × 844, 768 × 460, 1024 × 768, 1440 × 900 and 1920 × 1080 CSS pixels. A separate local axe-core 4.14.1 pass on Chromium checked ten synthetic views at each size, including preview, filters, confirmation, notifications and drawers. The first pass flagged missing durations in filmstrip button names. After correction the selected WCAG A and AA rules reported no violations on those views. The player content was synthetic. See the [hosting notes](hosting.md) for local TLS and header checks.

## Phase 5 manual checks

### Real Twitch and browser downloads

- [ ] In Firefox and Chromium, open **Privacy** and **How it works** before signing in. Check that the permission explanation matches Twitch. Decline once, then authorize as the broadcaster. The address should promptly return to `/` with no query. Confirm the account, viewer-created clips, representative dates, categories and missing metadata. Compare with the [library checklist](phase-2-acceptance.md), ignoring its superseded one-clip restriction.
- [ ] Select across pages, hide some selections and check the upper bound. With 23 reference clips and both formats expect up to 46, then 23 landscape and 12 portrait if availability is unchanged. Record live differences. Review counts must stay fixed when filtering the review. Check an unavailable orientation and try retrying unresolved checks separately.
- [ ] Note the current download folder, prompts and permissions. Firefox uses Settings → General → Files and Applications → Downloads. Chrome and Edge use Settings → Downloads. Temporarily choose an empty folder, disable individual prompts, allow multiple downloads when asked, and test a blocked handoff. **Sent to browser** leaves disk completion unknown. Inspect the browser list, wait for disk completion and play samples of each format. Restore the original folder, prompts and site permissions after testing.
- [ ] Open and search help during a transfer. Progress should continue. Follow the [recovery checklist](phase-4-acceptance.md) for pause, cancel after about 14 of 35, continue the remaining 21, connection loss, repeated reconnect, manual pause while offline and sign-out while busy. Confirm no duplicate handoffs. Move three copies, verify 32, retry three and verify 35. Rename a file and try a mismatch. A directory chooser may say upload. Files must stay local.
- [ ] In an extended session, confirm hourly validation and renewal, the five-minute warning and the fixed 24-hour limit on wake and during a run. Revoke authorization in Twitch settings and confirm the next failed validation clears the session. After reload, sign-out or expiry, only page size, sort and format should return. Check that Activity starts empty and saved files remain.

### Native directory permissions

- [ ] In installed Chrome and Edge, cancel the real picker, deny access and try a protected location. No transfer starts. Choose a dedicated subfolder and test a multi-file export. **Saved** follows write closure. **Verified** follows local readback. Repeat into the same folder and confirm numbered copies and intact originals.
- [ ] Revoke write access during a disposable batch where possible. After restoring access, check that continuation requires a click and uses the original folder. Test storage exhaustion only on a safe quota-limited volume. Confirm recovery after freeing space. Concurrent writers can race name checks, and interrupted writes can leave empty files.
- [ ] In Firefox or another browser without a directory picker, confirm browser instructions remain available. Try manual folder selection, cancellation and rechecking after renaming files. A dismissed picker must preserve previous evidence.

### Accessibility and visual judgment

- [ ] Use keyboard alone and a screen reader such as NVDA with Firefox and Chrome. Check heading changes, dates and errors, mixed page selection, sort direction, paging, hidden selections and progress. Follow preview arrows, Tab through the real Twitch controls and test Escape and focus return in every dialog. A change of download step should leave an active search or open drawer alone.
- [ ] Check the suggested help topic, expanded answers, no-match recovery, Privacy links, notification dismissal and the eight newest activity entries. Check meaningful announcements without repeated progress chatter. Confirm essential errors remain on screen after a message disappears.
- [ ] Inspect contrast, focus visibility and sticky controls at 200% and 400% browser zoom, a short window and phone widths down to 320 CSS pixels. Try reduced motion, high contrast, touch, wheel and drag. Check the right-side drawer and unobstructed export actions. Automated tests do not establish WCAG conformance.

## Before Phase 6

- [ ] Complete the [hosting contract and privacy review](hosting.md). Supply operator identity and contact, rights and deletion procedures, host and processor information, actual log fields, retention, backups and any necessary legal disclosures. Review content rights, storage and third-party embeds. Update the notice before public use.
- [ ] Confirm the public Twitch client ID, exact HTTPS callback, certificate and host ownership, security headers, cache rules, all logging layers and an operational rollback plan. Keep the final production build separate from synthetic acceptance builds.

## Phase 6 only, after authorization

Test the actual HTTPS origin with synthetic probes before real login. Check callback failure paths, log redaction throughout the hosting chain, live thumbnail and media hosts, CORS, native player controls and fullscreen at the required size. Confirm the narrow-screen Twitch fallback. Then run the second-broadcaster pilot with matching dashboard dates, multi-page selection, an empty folder and recovery. Record discrepancies separately. These checks are pending.
