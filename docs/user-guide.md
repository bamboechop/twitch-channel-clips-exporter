# Exporting your channel's clips

[Open Channel Clips Exporter](https://clips.bamboechop.at) and sign in with the broadcaster account for the channel you want to export. The library includes clips viewers created on your channel. Clips you made on other channels stay outside this library.

The library scans from channel creation through the start of the scan. Twitch does not report an authoritative inventory total. If a date window could not be checked, the library shows the clips retrieved so far and offers to retry the unresolved windows.

## Language

The app uses the first German or English entry in your browser’s language list, with English as the fallback. Use **DE** or **EN** in the header to switch at any time, even while downloading. This browser remembers your choice across sessions. Changing the interface language leaves your filters, selection, clip titles and filenames intact.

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

## Preview playback

Clip previews load Twitch’s official player on demand and pass the current hostname as the embed parent. Twitch requires HTTPS and a player at least 400 × 300 CSS pixels. The local HTTP app uses `parent=localhost`, but playback there depends on Twitch and browser behavior. Use an HTTPS origin to verify live playback. **Open on Twitch** is available in every preview, including on screens too narrow for the player. [Twitch embed requirements](https://dev.twitch.tv/docs/embed/) · [Clip iframe reference](https://dev.twitch.tv/docs/embed/video-and-clips/)
