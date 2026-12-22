# Channel Clips Exporter

A client-side tool for broadcasters to browse and export clips from their Twitch channel, including clips made by viewers. Search and filter the channel inventory, preview clips through Twitch, and select clips across pages. Review one or many clips and download the available landscape and portrait versions as individual MP4s.

The library scans from channel creation through the start of the scan. Twitch does not report an authoritative inventory total. If a date window could not be checked, the library shows the clips retrieved so far and offers to retry the unresolved windows.

## Help, activity and privacy

Open **How it works** before or after signing in. Search the questions or read the suggested topic for the current step. Help and **Session activity** leave an active export running. Use the history icon in the header or **Activity** in a notification to see the last eight messages, newest first. The history is private to this tab’s session.

**Privacy** explains what Twitch shares, browser storage, the optional player and local file checks. Sign-out, reload and the 24-hour cutoff discard the authenticated session. Disconnect the app in [Twitch settings](https://www.twitch.tv/settings/connections) to revoke access. Clear this site’s data to remove preferences. Saved files remain under your control.

## Batch review and export

1. Select clips across pages and filters. The library estimates the maximum for your chosen format. **Review export** freezes the selection, including hidden clips, and checks [Twitch’s temporary download links](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download) in batches of up to ten. Review search and status filters only change which rows you see.
2. **Unavailable** means Twitch has no version in that orientation. **Could not check** means availability is unresolved. Retry those checks or download just the ready files. If a later check finds more files, start another download from the same review. Completed files stay out of subsequent batches.
3. Keep the tab open. One transfer runs at a time. The app retries transient media failures after 2, 5 and 15 seconds and refreshes rejected links separately. Speed reflects received bytes. Size and remaining transfer time appear only with stable measurements and sufficient evidence for each remaining format.

### Browser downloads, including Firefox

Make a dedicated empty subfolder. Note your current download settings, temporarily choose the new folder, turn off individual prompts and allow multiple downloads if asked. Use **Settings → General → Files and Applications → Downloads** in Firefox or **Settings → Downloads** in Chrome and Edge. The app suggests unique names. The browser resolves conflicts on disk and may block downloads. **Sent to browser** confirms handoff only. Check the browser’s download list, then restore your settings. When there is one browser receipt, choose the saved MP4 to verify it locally, even if renamed.

### Direct folder access

Where supported, use **Choose folder** before starting. The browser may refuse Desktop or another protected directory. Try a dedicated empty subfolder. The app checks for existing names and adds numbered suffixes. Avoid other writers in that folder during the export because the [browser’s file creation API](https://developer.mozilla.org/en-US/docs/Web/API/FileSystemDirectoryHandle/getFileHandle) cannot reserve an absent name atomically. **Saved** means the write stream closed. After the batch, the app reads back each saved file once. **Verified** means the size and SHA-256 match. Nothing is uploaded. A write failure stops further writes and may leave an empty file.

If session validation interrupts automatic verification, keep the review open. Once the connection recovers, choose **Finish verification** to check only the outstanding saves in the original folder. Downloading the remaining files also includes those saves in the next verification pass. Neither action downloads an already saved file again.

## Recovery in the current tab

- **Pause** lets the current file finish and interrupts retry and rate-limit waits. **Resume** checks the session and destination and starts fresh speed measurements. The app waits for you even after reconnecting.
- **Cancel** holds the queue while you decide. The count can change if the current file finishes. Confirm to stop controllable work. Browser downloads already handed off may continue. **Download remaining files** skips completed transfers and leaves earlier failures for a separate retry. Progress for a new batch is shown separately from the overall file count.
- A running export can resume automatically after a connection loss. The app uses browser connectivity events and checks with Twitch after repeated media network errors. It confirms the session and destination before continuing. Pausing, canceling, discarding the review or ending the session stops automatic recovery.
- If a folder write fails, restore access or free space in the original folder. Choose **Check folder access**, then explicitly start the remaining files. The check confirms permission and folder access. A subsequent write can still fail if space is insufficient. The destination stays fixed after starting.
- **Back to library** keeps the library selection and filters. Confirming a return with work at risk discards this export. Starting a new review can download the same clips again. Sign-out also clears the selection. Receipts, hashes, links, folder handles and progress live only in this tab until discarded, reload, sign-out or the 24-hour deadline. A browser may omit its native leave-page warning.

### Verify and retry

For browser downloads, check the browser's own list, confirm downloads have finished, then use **Verify folder** and select the dedicated folder. Firefox and Chromium can show an upload-style directory chooser. The app reads the chosen files locally and sends nothing from that folder. Browser selection can include subfolders. A canceled chooser or an empty selection supplies no evidence. Direct-folder rechecks read files in the original directory.

Renamed files and numbered copies can match. Each file can satisfy one receipt. The app filters by byte length, then compares SHA-256 one file at a time. A nonmatching file at the expected name is a **Mismatch**. An absent match with no such name is **Missing**. An unreadable or stopped manual scan keeps the previous results. **Stop checking** can wait for an in-progress read or digest. Recheck if the folder changes.

Issues appear first in results. Search or filter by status and use **Retry** beside one orientation, or retry all eligible files. Check that you chose the correct folder first. Failed transfers and confirmed missing or mismatched copies are eligible. Unavailable formats, unreadable files and unverified handoffs alone do not trigger downloads. Retry unresolved Twitch checks separately. Direct saves are checked automatically after retries. For browser retries, wait for disk completion and verify again.

## Development

Use Node.js 24 and npm. [Register your own public Twitch application](https://dev.twitch.tv/docs/authentication/register-app/) with `http://localhost:5173/auth/callback` for development. Copy [.env.example](.env.example) to `.env.local` and fill in `VITE_TWITCH_CLIENT_ID`. Restart Vite after changes. Keep real IDs in ignored files. Never put secrets in Vite variables.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). Access and refresh tokens stay in tab memory. A reload ends the local session. Twitch bundles downloads and creating clips from VODs under `channel:manage:clips`. This app only reads clips and requests downloads. Only page size, sorting and format preferences can persist. Local verification reads the selected file on the device.

## Preview playback

Clip previews load Twitch’s official player on demand and pass the current hostname as the embed parent. Twitch requires HTTPS and a player at least 400 × 300 CSS pixels. The local HTTP app uses `parent=localhost`, but playback there depends on Twitch and browser behavior. Use an HTTPS origin to verify live playback. **Open on Twitch** is available in every preview, including on screens too narrow for the player. [Twitch embed requirements](https://dev.twitch.tv/docs/embed/) · [Clip iframe reference](https://dev.twitch.tv/docs/embed/video-and-clips/)

## Production build

On the VPS, clone `main` directly into `~/apps/clips.bamboechop.at` and copy [.env.production.example](.env.production.example) to `.env.production.local` once. Fill in your own Twitch client ID and Umami website UUID. Serve only `dist/` through nginx. Run `npm run deploy` from the checkout for the first build and each update. It pulls with `--ff-only`, checks the production settings, deletes `dist/` and `node_modules/`, installs locked dependencies and builds in place. The site is unavailable until the build succeeds.

For another host, register its exact HTTPS `/auth/callback` with your own Twitch application and adapt the nginx example and privacy notice. The built-in analytics integration runs exclusively on `https://clips.bamboechop.at`. A separate installation can use `npm ci` and `npm run build` without analytics.

Use `npm run build` for a local build without pulling or reinstalling. Self-hosted Umami counts start-page loads only on the exact production origin, with no tracker script or callback tracking. See [hosting and analytics](docs/hosting.md), [privacy review](docs/privacy-review.md), the [owner deployment runbook](docs/deployment.md) and [Phase 6 acceptance](docs/phase-6-acceptance.md).

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npx playwright install chromium firefox
npm run test:e2e
npm run build
```

Playwright starts its own synthetic development server on port 5175. Twitch authorization, Helix, media and the player are mocked. For the production procedure set `PLAYWRIGHT_PRODUCTION=1`. Playwright then builds separately into `test-results/phase6-build` with synthetic Twitch and Umami IDs and previews on 5174. The production-origin tests intercept the entire network, serve that output locally and mock analytics. Never publish test output. Traces, video and automated failure screenshots are disabled.

```powershell
npm run test:e2e
$env:PLAYWRIGHT_PRODUCTION = '1'
try { npm run test:e2e } finally { Remove-Item Env:PLAYWRIGHT_PRODUCTION }
```

On Linux use `PLAYWRIGHT_PRODUCTION=1 npm run test:e2e`. Set `FIREFOX_PATH` for another Playwright-compatible Firefox.

For installed Chrome or Edge, set `CHROMIUM_CHANNEL` to `chrome` or `msedge` and run `npm run test:e2e -- --project=Chromium`. Set `CAPTURE_RELEASE=1` for optional synthetic layout screenshots in ignored `test-results/phase5/`. Use only the isolated mocked tests for captures. Native picker permissions, live Twitch and hosted behavior require separate acceptance.

See [Phase 5 release checks](docs/phase-5-acceptance.md), the [Phase 4 recovery checklist](docs/phase-4-acceptance.md), [Phase 3 batch checklist](docs/phase-3-acceptance.md), [Phase 2 library checklist](docs/phase-2-acceptance.md), [Phase 1 checklist](docs/phase-1-acceptance.md) and [approved architecture](docs/v1-plan.md).
