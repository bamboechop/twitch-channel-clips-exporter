# Channel Clips Exporter

A client-side tool for broadcasters to download one clip from their own Twitch channel and verify the saved MP4 locally. Twitch returns the first clip ordered by views. A viewer can be its creator. This milestone shows one clip and exports one orientation per confirmation.

## Development

Use Node.js 24 and npm. Copy `.env.example` to `.env.local` and set `VITE_TWITCH_CLIENT_ID` to your Public Twitch application's client ID. Register `http://localhost:5173/auth/callback` for development and `https://clips.bamboechop.at/auth/callback` for the intended production host. Configure a future static host to serve the app at the callback path and exclude callback queries from access logs.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). Access and refresh tokens stay in tab memory. A reload ends the local session. Twitch bundles downloads and creating clips from VODs under `channel:manage:clips`. This app only reads clips and requests downloads. Only page size, sorting and format preferences can persist. Local verification reads the selected file on the device.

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

The browser tests mock Twitch authorization, Helix and media. Use a configured public client ID or set a dummy public ID for a test-only server. To exercise the production build, run `npm run build`, set `PLAYWRIGHT_PRODUCTION=1` in the environment, and run `npm run test:e2e`. Playwright starts a preview on port 5174 for that run. Optional environment overrides are `CHROMIUM_CHANNEL` and `FIREFOX_PATH` for installed Playwright-compatible browsers. Traces, video and automated failure screenshots are disabled.

See the [real-account acceptance checklist](docs/phase-1-acceptance.md) and [approved architecture](docs/v1-plan.md).
