# Development and testing

## Local setup

Use Node.js 24 and npm. [Register your own public Twitch application](https://dev.twitch.tv/docs/authentication/register-app/) with `http://localhost:5173/auth/callback` for development. Copy [.env.example](../.env.example) to `.env.local` and fill in `VITE_TWITCH_CLIENT_ID`. Restart Vite after changes. Keep real IDs in ignored files. Never put secrets in Vite variables.

```sh
npm ci
npm run dev
```

Open [the local app](http://localhost:5173). Access and refresh tokens stay in tab memory. A reload ends the local session. Twitch bundles downloads and creating clips from VODs under `channel:manage:clips`. This app only reads clips and requests downloads. Only page size, sorting, export format and a manual language choice can persist. Local verification reads the selected file on the device.

Keep the [English](../src/i18n/en.ts) and [German](../src/i18n/de.ts) Vue I18n messages in sync. Translate at render time so a language change updates existing errors and activity messages. Use stable values for filters, queue state and filenames. The catalog tests check interpolation and plural forms, and [browser tests](../tests/i18n.spec.ts) change language during a transfer.

## Production build

On the VPS, clone `main` directly into `~/apps/clips.bamboechop.at` and copy [.env.production.example](../.env.production.example) to `.env.production.local` once. Fill in your own Twitch client ID and Umami website UUID. Serve only `dist/` through nginx. Run `npm run deploy` from the checkout for the first build and each update. It pulls with `--ff-only`, checks the production settings, deletes `dist/` and `node_modules/`, installs locked dependencies and builds in place. The site is unavailable until the build succeeds.

For another host, register its exact HTTPS `/auth/callback` with your own Twitch application and adapt the nginx example and privacy notice. The built-in analytics integration runs exclusively on `https://clips.bamboechop.at`. A separate installation can use `npm ci` and `npm run build` without analytics.

Use `npm run build` for a local build without pulling or reinstalling. Self-hosted Umami counts start-page loads only on the exact production origin, with no tracker script or callback tracking. See [hosting and analytics](hosting.md), [privacy review](privacy-review.md), the [owner deployment runbook](deployment.md) and [Phase 6 acceptance](phase-6-acceptance.md).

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

Playwright starts its own synthetic development server on port 5175. Twitch authorization, Helix, media and the player are mocked. For the production procedure set `PLAYWRIGHT_PRODUCTION=1`. Playwright then builds separately into `test-results/phase6-build` with synthetic Twitch and Umami IDs and previews on 5174. The production-origin tests intercept the entire network, serve that output locally and mock analytics. Never deploy a synthetic build. Only share screenshots after checking that all content is synthetic and contains no credentials or private details. Traces, video and automated failure screenshots are disabled.

```powershell
npm run test:e2e
$env:PLAYWRIGHT_PRODUCTION = '1'
try { npm run test:e2e } finally { Remove-Item Env:PLAYWRIGHT_PRODUCTION }
```

On Linux use `PLAYWRIGHT_PRODUCTION=1 npm run test:e2e`. Set `FIREFOX_PATH` for another Playwright-compatible Firefox.

For installed Chrome or Edge, set `CHROMIUM_CHANNEL` to `chrome` or `msedge` and run `npm run test:e2e -- --project=Chromium`. Set `CAPTURE_RELEASE=1` for optional synthetic layout screenshots in ignored `test-results/phase5/`. Use only the isolated mocked tests for captures. Native picker permissions, live Twitch and hosted behavior require separate acceptance.

See [hosted acceptance](phase-6-acceptance.md) for owner checks and the second-broadcaster pilot. The [archive](archive/README.md) contains the original design and earlier test scenarios.
