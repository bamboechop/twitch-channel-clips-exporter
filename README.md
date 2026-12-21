# Channel Clips Exporter

A client-side tool for broadcasters to browse and export clips from their Twitch channel, including clips made by viewers. Search and filter the channel inventory, preview clips through Twitch, and select clips across pages. Phase 2 reviews exactly one selected clip and downloads one MP4 per confirmation. Verify the saved file locally. Multi-clip export is planned for Phase 3.

The library scans from channel creation through the start of the scan. Twitch does not report an authoritative inventory total. If a date window could not be checked, the library shows the clips retrieved so far and offers to retry the unresolved windows.

## Development

Use Node.js 24 and npm. Copy `.env.example` to `.env.local` and set `VITE_TWITCH_CLIENT_ID` to your Public Twitch application's client ID. Register `http://localhost:5173/auth/callback` for development and `https://clips.bamboechop.at/auth/callback` for the intended production host. Configure a future static host to serve the app at the callback path and exclude callback queries from access logs.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). Access and refresh tokens stay in tab memory. A reload ends the local session. Twitch bundles downloads and creating clips from VODs under `channel:manage:clips`. This app only reads clips and requests downloads. Only page size, sorting and format preferences can persist. Local verification reads the selected file on the device.

## Preview playback

Clip previews load Twitch’s official player on demand and pass the current hostname as the embed parent. Twitch requires HTTPS and a player at least 400 × 300 CSS pixels. The local HTTP app uses `parent=localhost`, but playback there depends on Twitch and browser behavior. Use an HTTPS origin to verify live playback. **Open on Twitch** is available in every preview, including on screens too narrow for the player. [Twitch embed requirements](https://dev.twitch.tv/docs/embed/) · [Clip iframe reference](https://dev.twitch.tv/docs/embed/video-and-clips/)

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

The browser tests mock Twitch authorization, Helix, media and the clip iframe. Use a configured public client ID or set a dummy public ID for a test-only server. To exercise the production build, run `npm run build`, set `PLAYWRIGHT_PRODUCTION=1` in the environment, and run `npm run test:e2e`. Playwright starts a preview on port 5174 for that run. Optional environment overrides are `CHROMIUM_CHANNEL` and `FIREFOX_PATH` for installed Playwright-compatible browsers. Traces, video and automated failure screenshots are disabled.

See the [Phase 2 real-account acceptance checklist](docs/phase-2-acceptance.md), the [Phase 1 checklist](docs/phase-1-acceptance.md) and [approved architecture](docs/v1-plan.md).
