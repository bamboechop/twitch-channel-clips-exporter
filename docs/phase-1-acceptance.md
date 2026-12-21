# Real-account Phase 1 acceptance

Repeat in Firefox and Chromium with a broadcaster account that has clips.

- [ ] Open the local app. Inspect the landing page and permission explanation at desktop and mobile widths.
- [ ] Decline Twitch consent. Confirm the app offers sign-in again and the address bar contains no callback parameters.
- [ ] Sign in and confirm the account name and a clip from your channel. A viewer-created clip is eligible. The first result is view-ranked.
- [ ] Select the clip, choose a preferred format, review availability and return to the library. Confirm the selection survives Back.
- [ ] Confirm one available orientation and download the MP4. Check the browser download list and play the saved file. The app should say **Sent to browser**.
- [ ] Choose the saved file for verification. Check for **Verified**. Rename it and repeat. Try a different file and confirm a mismatch.
- [ ] Sign out. Sign in again and check for an empty selection. Reload and verify sign-in is required. Inspect storage keys without recording token values or URLs.
- [ ] On a channel without clips, check the empty state. Disconnect the app on Twitch and confirm the next validation or authenticated request returns to sign-in. Test session renewal and the 24-hour cutoff during an extended session.

Record browser, outcome and any visible error message. Keep authorization parameters, network traces and media URLs out of acceptance notes.
