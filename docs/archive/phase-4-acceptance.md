# Phase 4 broadcaster acceptance

Run the browser workflow in current Firefox and Chromium at [localhost](http://localhost:5173). Repeat direct saves in a Chromium browser offering **Choose folder**. Use a disposable dedicated folder with enough space, no other writers and no private files. Record browser version, viewport, counts, timing and outcome. Keep credentials, paths, thumbnails, network traces and temporary links out of reports.

## Browser downloads

- [ ] Note your normal settings. Temporarily select the empty folder and disable individual save prompts. Allow multiple downloads when asked. Sign in as the broadcaster, select clips across pages and choose Both formats. Check the [batch review expectations](phase-3-acceptance.md). The reference selection has 23 clips and 35 available files. Substitute actual counts if availability differs.
- [ ] Start once. Pause during a transfer. Wait for the current file, confirm counts stop, switch tabs and return. Resume twice quickly. Expect fresh speed estimates only after sufficient new data and one handoff per available file.
- [ ] Repeat in a fresh folder. Open Cancel while running. Let the current operation finish and check the counts update without starting the next file. Dismiss with Escape. Pause and dismiss again using **Stay paused**. Confirm focus returns and no work starts while paused.
- [ ] Confirm cancellation after about 14 handoffs. Record the settled count. With 14 of 35 complete, expect 21 remaining, even after switching tabs. Continue and compare the new batch with overall progress. Check the original files are untouched. The browser may finish earlier handoffs independently.
- [ ] Inspect browser failures or blocked downloads and play samples. Confirm **Sent to browser** remains until verification. Wait for disk completion and check the confirmation box. Dismiss **Verify folder** once. Select the correct folder and compare with the browser's list. The browser may describe file selection as uploading. Nothing from the folder should leave the device.

## Verification and selective recovery

- [ ] Rename two copies, including a numbered suffix. Add an unrelated file. Recheck and confirm all 35 still match. Stop a long recheck, then dismiss the chooser. Previous results should remain. If practical, deny access and repeat.
- [ ] Move three files outside the selected directory tree. Expect 32 verified and three missing. Search and filter the list. Confirm the affected orientations and their successful siblings. Check the retry warning and dismiss it once.
- [ ] Retry all three, wait for disk completion and verify again. Expect exactly three new transfers, 35 verified and no missing or failed files. Check the other 32 copies are unchanged.
- [ ] With disposable copies, move one portrait out and replace it with a different video under its expected name. Check for mismatch. Retry just that orientation. Confirm its landscape sibling and the mismatched file remain untouched. Recheck. Test single-file verification separately with a renamed copy.
- [ ] If an isolated transfer fails after retries, confirm the queue continues. Retry that file and compare the overall count. Keep unresolved availability checks separate and confirm newly available formats require an explicit start.

## Direct saves in Chromium

- [ ] Choose a dedicated subfolder. Include a conflicting name from a previous run. Confirm numbered copies, intact original bytes, **Saved** only after successful writes and automatic verification after the batch. Repeat pause, cancel and continuation.
- [ ] During a batch, revoke write access if practical. Expect further writes to stop without switching destinations. Restore access to the original folder, check access, wait and confirm nothing starts until you explicitly continue. Check previous receipts and automatic verification. Test low space only on a safe quota-limited test volume.
- [ ] Repeat the rename, move and selective retry checks using **Recheck folder**. Confirm new direct writes are verified automatically. Stop automatic verification and use **Finish verification** to check outstanding saves without new downloads.

## Connection and session

- [ ] Disconnect during an active transfer. Restore connectivity and focus the tab repeatedly. Expect a single continuation after Twitch validation and destination checks. Repeat with manual pause and confirmed cancellation while offline. Both must stay stopped.
- [ ] Dismiss and confirm **Back to library** while work remains. Check selection, filters, sorting, page, scroll and keyboard focus. Reconnect and verify abandoned work stays stopped.
- [ ] Dismiss and confirm sign-out while running, while offline and with unverified receipts. Check saved files remain and sign-in starts empty. Only page size, sorting and format preferences may persist.
- [ ] After interacting with the page, attempt reload during progress and dismiss any native warning. Browsers can suppress it. Repeat after all files verify. Reload must always start signed out. During a long session check the warning and 24-hour limit, including while offline.
- [ ] At 320, 390 and desktop widths check the steps, clip statuses, progress, actions and dialogs. Tab and Shift+Tab should stay inside a dialog. Escape should dismiss it with focus restored.

## Evidence boundary

Automated tests use synthetic OAuth, Twitch responses and MP4s. Browser directory selection uses a local test fixture. Some picker and write failures use in-memory doubles. Chromium also writes to an origin-private test directory behind a stub picker. Live account behavior, native OS permissions, disk completion and real storage limits require the checks above.
