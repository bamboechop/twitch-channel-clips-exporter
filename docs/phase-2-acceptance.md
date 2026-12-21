# Real-account Phase 2 acceptance

Use Firefox and Chromium with a broadcaster account that has several pages of clips. Use the local app for library and export checks and a registered HTTPS origin for authoritative playback checks. Record the browser, viewport, outcome and visible error wording. Keep credentials, authorization parameters, temporary links, network traces and private clip details out of the notes.

## Channel inventory and recovery

- [ ] Sign in. Confirm the library includes clips made by viewers on your channel and excludes clips you made on other channels. Compare a few recent and older date ranges with Twitch using the same bounds. Treat total counts as observations because Twitch supplies no snapshot or authoritative total.
- [ ] On a channel with more than 1,000 clips, sample the earliest years and several busy windows. Confirm clips are unique by ID, including clips with repeated titles.
- [ ] Interrupt connectivity during a longer scan. Confirm requests stop after bounded retries, the library explains incomplete coverage, and already retrieved clips survive. Reconnect and use **Retry remaining clips**.
- [ ] Cancel during the initial scan and repeat with **Sign out**. Sign in again to check that no earlier scan can repopulate the new session.
- [ ] Check an account without available clips and compare that result with a connection failure. Missing game names or broken images should leave their clips selectable.

## Library and preview

- [ ] Search by title, game and creator. Combine game, creator, language, custom dates, minimum views, duration and Featured only. Check both ends of a local date range and verify that an inverted range prompts for correction.
- [ ] Expand a facet, select a lower-ranked option and collapse it. Narrow the results with another facet and check the counts. Clear the filters and confirm the selection survives.
- [ ] Try all sort fields, both directions, page sizes, page jump and previous/next. Scroll and confirm the heading, search and filters stay accessible. On mobile, open and dismiss the filter drawer and verify the summary fits.
- [ ] Select one page, then all matching clips across pages. Deselect one page and check selections on other pages. Check **Selected only**, the count outside current filters and **Clear all**.
- [ ] Open a preview. On HTTPS verify real playback, native controls, fullscreen, and a working **Open on Twitch** link. Change clips and close the dialog while playing. Confirm playback stops.
- [ ] Preview the last clip on a page and go next. Try following clips via arrow keys, mouse wheel, mouse drag, horizontal trackpad and touch. Check that dragging does not select a new thumbnail and browser zoom still works.
- [ ] Deselect the current clip from a preview opened in Selected only. Confirm preview navigation stays intact, then close with Escape and check focus and scroll position. At 390 px and below, confirm the official Twitch link replaces the iframe.

## Export and session

- [ ] Check the three format estimates. Confirm that Review export is disabled with multiple selections and explains the Phase 3 limit. Select exactly one clip and review its available formats.
- [ ] Go back from review and check selection, filters, sort, page, scroll and focus. Reopen review and download one available orientation. Play the MP4 and verify it locally, then rename it and verify again. Check a mismatched file and the confirmation before discarding an unverified receipt.
- [ ] Set a format, page size and sort direction. Filter and select clips, then reload. Sign in again and check that only those preferences return. Repeat with browser storage blocked where possible.
- [ ] Check Twitch consent denial, permission revocation, renewal and the 24-hour session limit using the [Phase 1 checklist](phase-1-acceptance.md). Confirm the expiry warning remains visible during a connection interruption.

Automated tests use synthetic channel data, token responses, media and iframe content. Live Twitch playback and live account behavior require this checklist.
