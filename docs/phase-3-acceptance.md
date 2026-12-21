# Phase 3 broadcaster acceptance

Run the browser path in current Firefox and Chromium with your own broadcaster account. Repeat the direct path in Chrome or Edge. Use a disposable folder with ample space, keep this tab open and record only browser version, viewport, counts, timing and outcome. Keep private clip details, account identifiers, credentials, local paths and network traces out of reports.

## Review

- [ ] Sign in at [localhost](http://localhost:5173). Select the known 23 clips across pages. Hide some selections with search or filters. Confirm Landscape and Portrait each show **Up to 23 files**, and Both formats shows **Up to 46 files**. No downloads should begin.
- [ ] With Both formats selected, open **Review export**. Check the 23 rows, durations, dates, distinct orientation statuses and the counts **35 files from 23 clips**, **23 landscape**, **12 portrait** and **11 clips have no portrait version**. If the live channel or availability changed, record the observed counts separately.
- [ ] At 1440, 390 and 320 px check the loading and loaded views. Verify the panel moves above the list on mobile. Tab to the thumbnail fan, expand it with keyboard or hover, then check search, status filtering and clearing an empty result. The download count must stay unchanged.
- [ ] Use **Back to library**. Confirm selection, search, filters, sort, page, scroll and keyboard focus. Try a single portrait-only request for a clip without one. Check the explanation and disabled download.
- [ ] If checks fail, compare checked and unresolved counts. Retry only the unresolved IDs or explicitly start a partial export. After that export, retry outstanding checks. Confirm newly available files require another click and earlier files are untouched.

## Browser downloads

- [ ] Note your previous settings. Create an empty folder. In Firefox use Settings → General → Files and Applications → Downloads. In Chrome or Edge open Settings → Downloads. Choose the folder and temporarily disable individual save prompts.
- [ ] Review the 23 clips again and start **Download 35 files** once. Allow multiple downloads when prompted. Check the current title, orientation and file counts. Speed and estimates may be absent on short or stalled transfers.
- [ ] Compare **Sent to browser** with the browser’s own completed, blocked and failed downloads. Wait for disk completion. Count the individual MP4s and play samples of each orientation. Restore the original folder, prompts and any temporary site permissions.
- [ ] In a separate single-file export, verify a different file, then the correct file renamed. Confirm a mismatch and then **Verified**. Dismiss the discard warning for an unverified receipt and check it remains available.

## Native folder writes

- [ ] In a supported browser dismiss **Choose folder**. Confirm no download. Decline access or try a protected location. Confirm the subfolder suggestion, then choose a dedicated empty subfolder. Check its name, change folders and switch back to browser downloads before starting.
- [ ] Choose the subfolder again. Run the 35-file export. Confirm saves finish before automatic verification starts. Expect 35 saved and 35 verified with no transfer or verification issues if availability is unchanged. Check the folder independently.
- [ ] Start a fresh review for a few of the same files into that folder. Include a same-size original and duplicate titles. Confirm numbered copies, unchanged originals and automatic verification of the new files only. Avoid simultaneous writers.
- [ ] In a disposable test, if practical revoke write permission during a batch. Check that subsequent writes stop, the browser destination is never selected automatically and earlier receipts remain visible. If an already closed test copy is removed before verification, it must not show **Verified**.
- [ ] Check sign-out cancellation, confirmed sign-out, reload and session expiry. Verify only page size, sort and format persist. A new sign-in must start with an empty selection and no receipts.

## Evidence boundary

Playwright uses synthetic inventory, OAuth responses, media and a stub picker with a Chromium origin-private test directory. Vitest also simulates failed writes and mismatched contents. These checks do not establish live Twitch behavior, native OS picker permissions, disk completion or real-world throughput. Manual batch verification, selective retry and the other Phase 4 recovery actions are outside this checklist.
