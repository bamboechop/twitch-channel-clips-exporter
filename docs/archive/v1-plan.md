# Channel Clips Exporter v1

Approved design and architecture for [clips.bamboechop.at](https://clips.bamboechop.at). The milestones below describe the work and acceptance checks for v1. The live results at the end belong to the PoC.

## What we are building

A broadcaster signs in, finds clips from their own channel, reviews available formats, and explicitly starts an export of individual MP4 files. They can check the destination folder locally and retry just the missing or failed files. The session lives in one tab.

**Start from `main` on `codex/v1-foundation`.** Preserve the [approved prototype](https://github.com/bamboechop/twitch-channel-clips-exporter/tree/c7ed90b3566f7b172d2e508a7d734506a0d3b174/src/prototype) as the visual reference and the [working PoC](https://github.com/bamboechop/twitch-channel-clips-exporter/tree/feature/initial-poc) as the reference for Twitch and file handling. Port the chosen components, assets, algorithms and tests in small slices. Keep simulated playback, fixture accounts, scenario switching and alternative layouts out of the production entry point.

**Deploy a static app over HTTPS.** The host serves built assets and the OAuth callback shell. The browser talks directly to Twitch, downloads media and reads user-selected files locally. Self-hosted Umami counts only production start-page loads through a [fixed request](../hosting.md). Callback documents and application actions are excluded. No application server, database, persistent jobs, ZIP processing or scheduled exports. A backend, unofficial endpoint or dashboard automation would require a separate decision.

## Code and state ownership

Use Node 24, npm, Vite, Vue 3 with strict TypeScript, Tailwind, Lucide, TanStack Table for Vue, Vitest and Playwright. Build dialogs and drawers with native HTML `<dialog>` elements and shared Vue components. Keep styling, focus management and reduced-motion behavior consistent across them. Use the MIT license for project code.

| Area | Owns | Boundary |
| --- | --- | --- |
| `src/app` | One session, current screen, help and activity, navigation guards | Creates services and disposes them on sign-out |
| `src/twitch` | PKCE, token validation, authenticated Helix requests, pagination, rate limits, response mapping | Exposes typed methods and errors. Keeps credentials and temporary links private |
| `src/library` | Inventory, filters, sorting, page, selection and preview | Passes a frozen selection and format to review |
| `src/export` | Availability, queue transitions, progress, pause, cancellation and retries | Pure TypeScript rules plus one async runner. Exposes read-only rows and commands |
| `src/files` | Media fetch, naming, browser handoff, directory writes and verification | Returns a receipt per file. Never receives the OAuth token |
| `src/ui` | Shared controls, dialogs, loading and illustrated states | Receives presentation data and emits actions |

Create the session composables once and share them through typed Vue `provide` and `inject`. Components read state and call commands. Keep Twitch access, the queue engine and verification independent of Vue so Vitest can exercise them with a fake clock, network and filesystem. Keep the library alive during review so Back restores filters, selection, page and scroll. Use explicit screen transitions and serve the callback at a real path. Defer Pinia, Router and TanStack Query for v1.

### What survives a reload

| Lifetime | Contents | Rules |
| --- | --- | --- |
| Browser preferences in `localStorage` | Page size, sort field and direction, export format | Store only those fields in a versioned record shared by this browser profile on this origin. First visit defaults to 25 rows, newest first and Both formats. Validate values and fall back to defaults if storage is unavailable or malformed. Keep preferences on sign-out |
| One OAuth redirect in `sessionStorage` | Random state and PKCE verifier | Consume once and clear on success, error or expiry |
| Authenticated tab in memory | Tokens, account, inventory, search, filters, selection, queue, URLs, receipts, hashes, folder handles and activity | Dispose on reload, tab close, sign-out or session expiry. A fresh login starts with no selection or export progress |
| User's filesystem | Downloaded MP4 files | Leave previously saved files untouched |

Change preferences only in response to user choices. Never serialize a whole composable or store an account identifier in the preference record. If writes are blocked, keep the current choices in memory for the session.

## Data flow and failure rules

### 1. Sign in and bind the channel

- Use the public Twitch app with authorization code + PKCE S256. The shared registration already includes `http://localhost:5173/auth/callback` and `https://clips.bamboechop.at/auth/callback`. Expose only the public client ID via `VITE_TWITCH_CLIENT_ID`. Explain that `channel:manage:clips` also permits clip creation from VODs, even though this app only reads and requests downloads. [Twitch OAuth](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/) · [Scopes](https://dev.twitch.tv/docs/authentication/scopes/)
- Check OAuth state and remove callback parameters from history immediately. Validate the client ID, user ID and scope on login, hourly thereafter and on wake if overdue. Block further work until an overdue check succeeds. [Token validation](https://dev.twitch.tv/docs/authentication/validate-tokens/)
- **Renew automatically within the session.** On access token expiry, all affected requests wait for one shared refresh. Replace the token pair in memory, validate the same account and scope, and retry each affected Helix read at most once. Discard late responses from ended sessions. Stop and clear the session on confirmed revocation, invalid refresh credentials, changed identity or lost scope. Pause for a network outage. A rejected media link goes through link renewal separately. [Twitch token refresh](https://dev.twitch.tv/docs/authentication/refresh-tokens/)
- **End the session 24 hours after successful sign-in.** This is an app limit. Activity and token renewal never extend it. Warn before expiry, including during an export. Check the deadline on wake and before resuming work. At expiry stop app-controlled work, dispose of the session and show the sign-in prompt. There is no shorter idle timeout.
- Always derive the broadcaster and editor IDs from the validated account. Include viewer-created clips on that channel. Reject foreign broadcaster IDs and ignore URL parameters that try to select a channel.

### 2. Build the library

Freeze the scan end time and read from account creation to that instant. Request up to 100 clips per page. Follow cursors within each time window. Twitch describes an approximate 1,000-result ceiling per query. Split dense windows conservatively at 800 results, overlap boundaries, deduplicate by clip ID and enforce exact bounds locally. Stop on repeated cursors or an unsplittable dense interval. Mark unresolved windows as incomplete and offer targeted retry. Never present an incomplete scan as the entire channel. [Get Clips](https://dev.twitch.tv/docs/api/reference/clips/)

Resolve unique game IDs in batches of up to 100. Missing names get a fallback and must never drop clips. [Get Games](https://dev.twitch.tv/docs/api/reference/games/)

- Keep a single selection set keyed by Twitch string ID, initially empty. Separate **Select page** and **Select all matching**. Preserve selections across filters and pages, expose hidden selections and support **Selected only**. Default to newest first, 25 rows, with 50 and 100 options. Use ID as a stable tie-breaker.
- Keep the heading, search and filter controls sticky. Open filters to the left of the list and shrink it on desktop. Skip the extra pill row. Match titles, creators and games. Support year, month and inclusive local dates using the start of the next local day as the exclusive end. Include minimum views, duration, featured status, game, creator and language.
- Combine choices within one facet with OR and across facets with AND. Count using all other filters, show the top five with **Show more** and keep selected values reachable. Use one filtering pipeline for counts, pagination and bulk selection.
- Preserve the preview modal and wheel, drag and keyboard filmstrip. Load the official Twitch clip iframe on demand with the correct `parent` and unobstructed native controls. Remove it on close. Offer **Open on Twitch** where the 400 × 300 minimum cannot fit or embedding is unavailable. Test on HTTPS. [Embedding requirements](https://dev.twitch.tv/docs/embed/) · [Clips iframe](https://dev.twitch.tv/docs/embed/video-and-clips/)

### 3. Review availability

**Library counts are upper bounds.** For 23 clips and Both formats, show **Up to 46 files** above Review export. Landscape and Portrait each show up to 23. Freeze the selected IDs and format on review. Fetch download links only for that selection. Match responses by ID, never by order. [Get Clips Download](https://dev.twitch.tv/docs/api/reference/clips/#get-clips-download)

| Twitch result | User sees | Queue behavior |
| --- | --- | --- |
| URL for a requested format | Ready | One job per clip ID and orientation |
| Explicit null for a format | Unavailable | Exclude it from the download count and retries |
| Omitted clip or failed batch | Could not check | Show unresolved count and retry affected IDs |
| No ready files | Explain unavailable formats or unresolved checks and offer the appropriate action | Disable download until at least one file is ready |

Allow a partial export after a clear warning. If 295 of 300 clips have been checked and five remain unresolved, show both counts and the number of ready files. Offer **Retry 5 checks** and a download action labeled with the ready file count. Starting freezes that set of jobs. Keep unresolved checks visible in results. If a later check finds more files, require an explicit start for those additions and skip completed jobs. Keep the outstanding count visible even if every ready file succeeds.

Use batches of up to ten clip IDs, shared pacing below 100 download lookups per minute and the Helix rate-limit headers. Honor reset times on 429. Use bounded backoff for transient failures with interruptible waits. Keep signed URLs in a private, short-lived map. Refresh stale links in batches and retry a rejected link once with a fresh URL. Never assume a fixed link lifetime. [Clips API](https://dev.twitch.tv/docs/api/reference/clips/) · [Twitch rate limits](https://dev.twitch.tv/docs/api/guide/)

Show **35 files from 23 clips** for the PoC fixture, with 23 landscape, 12 portrait and one explanation for the 11 unavailable portraits. Keep one searchable, filterable row per clip with thumbnail, duration, date and separate format statuses. The panel sits on the right on desktop and above the list on mobile. Keep the three-thumbnail fan expanding to five on hover where enough clips exist. Filtering this list never silently changes the export.

### 4. Transfer, verify and recover

Run one export and one app-controlled file transfer at a time. Fetch directly from the returned HTTPS media URL without credentials or Helix headers. Calculate size and SHA-256, release buffers and revoke object URLs after a safe handoff. Measure memory and throughput before considering parallelism. A fetch failure alone cannot identify CORS as the cause.

Always show completed and total file counts. Measure transfer speed from recent bytes over active transfer time. Show an estimated total size and time remaining only with sufficient evidence, such as known lengths or representative completed files for each remaining format and stable throughput. Label estimates, hide them during stalls or pauses, and reset speed samples on resume. For browser downloads the estimate ends at handoff. Do not fetch every video just to produce an estimate.

| Destination | Interaction | Strongest claim before verification |
| --- | --- | --- |
| Browser downloads, including Firefox | Show browser-specific steps to temporarily select a dedicated folder, allow multiple downloads and restore settings afterwards | **Sent to browser** after handoff. Browser completion is unknown |
| User-granted folder | Offer **Choose folder** on supported browsers, from a click. Suggest a subfolder if Desktop is blocked. Keep browser downloads available | **Saved** after the writable stream closes successfully |

Detect folder support by capability. Dismissing a picker must never start downloads. Use an exposed safe Twitch filename when available, otherwise timestamp, sanitized title, clip ID and orientation. On direct writes choose a unique suffix for each collision, including retries. Keep both files even if names and sizes match. For browser downloads suggest a unique name within the run and explain that the browser resolves conflicts on disk. [Directory picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker)

**Verify direct folder writes automatically in one pass after each batch**, including retries. Read back the files written by that batch and compare them with their receipts. For browser downloads, offer **Verify folder** after the user confirms downloads have finished. Keep the manual check available for later recovery in both modes.

- Track availability, transfer outcome and verification separately. Keep receipts with expected byte count, digest and suggested filename. Verify user-selected files locally by size then hash, allowing renamed files. Consume each matching local file once. A canceled or unreadable folder check must leave earlier results intact.
- **Pause** stops scheduling after the current file. **Cancel** confirms, aborts controllable transfers and retains unfinished jobs in this tab. Reconcile any write or browser handoff already completed. **Continue** processes only remaining jobs. **Retry** targets failed or missing files. Show issues first. Never resend browser handoffs solely because they are unverified.
- Use an abort signal per run and check the run identity before applying late responses. Prevent double starts. Sign-out during export confirms loss of progress and tears down timers, network activity, directory handles and session state. Already handed-off downloads remain under browser control.
- Keep the export screen active throughout the run. Returning to the library with unfinished work requires confirmation to stop the run and discard its progress. Preserve the library selection. While progress is at risk attach a browser unload warning, then remove it. Browsers supply generic wording and may omit the prompt. Never depend on it for cleanup or recovery. [Browser unload behavior](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event)

### 5. Queue recovery rules

| Event | Action | Resume condition |
| --- | --- | --- |
| Isolated transient fetch or server error | Retry up to three times after roughly 2, 5 and 15 seconds. Make waits cancelable | After exhaustion mark only that file failed, continue the queue and offer a selective retry |
| Rate limit | Hold affected API requests until reset | Continue when allowed if still running |
| Connection lost | Retain unfinished jobs and record whether the user had a running export | Automatically continue that run once connectivity is confirmed and the session and destination are valid |
| User paused, canceled or left the run | Clear automatic resume intent, including while offline | User action required. Focus, reconnect and late timers cannot restart it |
| Folder permission lost or storage full | Pause and explain how to restore access or free space | Require a successful destination check and user confirmation |
| Session ended | Dispose of the queue and prevent late callbacks from starting work | Fresh sign-in and new export required |

## Delivery order

Each milestone ends in a runnable build. Keep local fixtures and mocked requests in tests. Run type checks, Vitest and a production build on every slice, adding Playwright coverage as the screens land.

| Milestone | Deliverable | Acceptance check |
| --- | --- | --- |
| 1. First working export | Project setup, landing page, branding, session lifecycle and one real own-channel clip through review and browser download | Fresh sign-in, one MP4 verified locally, sign-out clears state. Cover denial, wrong state, concurrent renewal, expiry and foreign channels |
| 2. Complete library | Windowed scan, game lookup, sticky controls, filters, table, selection, pagination, preferences and preview | 137 clips retain selections across pages. Test reload, blocked storage, dense 1,000+ fixtures, duplicate boundaries, daylight-saving dates, failed windows and small screens |
| 3. Batch review and export | Format estimates, partial availability, responsive review, destination guidance, sequential transfers, progress estimates and automatic folder verification | 23 clips produce lookups of 10 + 10 + 3 and 35 available jobs. Test null, omitted and reordered entries, expired links, denied permission and filename collisions |
| 4. Recovery | Pause, cancel, continue, offline recovery, navigation guards, manual verification and selective retry | Stop after 14 of 35 completed and continue with 21. Move three files, detect 32 verified and three missing, retry only three and verify all 35 |
| 5. Release candidate | Help drawer, bottom-left activity, accessible focus and reduced motion, browser checks, hosting configuration and privacy notice | Production build passes Firefox and Chromium scenarios. Check real Chrome and Edge directory writes, restored download settings, browser restrictions, token expiry, 429 and offline recovery |
| 6. Production preparation and hosted pilot | Prepare privacy, analytics and the [deployment runbook](../deployment.md). The owner deploys after review, then follows [staged acceptance](../phase-6-acceptance.md) | Compare inventory with that channel's dashboard over matching dates. Verify a multi-page export and recovery in a clean folder and record any discrepancies |

Build loading, empty and error states with each screen. Use illustrations for sign-in, the three empty states, access declined, expired session and connection loss. Skeletons must share the final container, columns, sidebar and breakpoints. Compare desktop and mobile screenshots against the archived design, including scroll, keyboard, dialog focus return and smooth help drawer transitions.

### Regression scenarios for the architecture decisions

| Test | Expected outcome |
| --- | --- |
| Change page size, sort order and format, filter and select clips, then reload during an export | After signing in again, only the three preferences return. No search, selection, jobs or credentials survive. Malformed preferences fall back safely |
| Several Helix calls encounter expiry together | One refresh, validated identity and one replay per affected request. Signing out during refresh cannot restore the session |
| Advance the clock past 24 hours during a run or while asleep | Active tabs warn before expiry. No further work starts after the deadline, even after a refresh or reconnect. Existing downloads remain on disk |
| Review 300 landscape clips with five unresolved IDs and 295 ready | Allow 295 downloads. Retry only the five checks and require confirmation for newly ready jobs. No duplicate transfers |
| Lose connectivity while running, then reconnect twice | One automatic continuation. Repeat with manual pause or cancel while offline and expect zero continuations |
| Repeatedly fail one file, then recover later | Move on to the next file after the retry budget. A manual retry only requests the failed file. At most one media transfer is active |
| Export into a folder with a conflicting filename and verify twice | Original bytes remain untouched. A uniquely named copy is verified automatically. A later manual check cannot assign one local file to two receipts |
| Stream unknown-length files, then pause and resume | File counts stay accurate. Insufficient samples, stalled transfers and pauses never produce a misleading speed or ETA |

## Release checks

- **Evidence.** The [live PoC trial](https://github.com/bamboechop/twitch-channel-clips-exporter/blob/design/export-prototype/docs/proof-of-concept-results.md) verified the 35-file Firefox run and recovery. It also covered one native folder write. Repeat these with v1 and add a real multi-file folder save. Use synthetic 300-clip runs for 30 initial lookup batches, bounded memory and cancellation. Keep simulated, local live and hosted results separate.
- **Hosting.** Serve the static build and route `/auth/callback` to the app. Verify the registered production callback, use HTTPS and test a direct callback load. Exclude callback queries from access and error logs. Check response headers, allowed Twitch media and frame origins, OAuth failures and missing assets against the production build.
- **Privacy.** Keep tokens, signed URLs and folder contents out of logs, diagnostics, browser storage and test artifacts. Verify session disposal and inspect browser storage after sign-out. Document the three preference settings and review actual host logs, retention, local storage disclosures, on-demand embeds, contact and deletion instructions before a public launch. [Twitch Developer Services Agreement](https://legal.twitch.com/en/legal/developer-agreement/)

The first implementation checkpoint is the one-file path in milestone 1. It exercises the real deployment boundaries early and gives the remaining screens a working session, file receipt and error model to build on.
