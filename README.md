# Channel Clips Exporter

## Approved UI prototype

This branch preserves the approved design and the earlier browser proof of concept. With Node 24 and npm, run `npm ci` and `npm run dev`, then open the [prototype welcome screen](http://localhost:5173/?variant=final&step=welcome). No Twitch account or environment file is needed for the prototype.

Use the bottom menu to jump between scenarios, including browser downloads, a folder picker, canceling an export and continuing with the remaining files. The [23-clip library](http://localhost:5173/?variant=final&step=library) starts with everything selected. The [137-clip library](http://localhost:5173/?variant=final&step=library&sample=large) exercises filtering and pagination.

The prototype simulates sign-in, video playback, file transfers, folder access and verification. The `variant` query parameter opens it only in development. Opening the root URL without that parameter runs the separate Twitch proof of concept described below.

## Browser proof of concept

Local browser proof of concept for exporting clips from the signed-in broadcaster’s own channel.

The [live trial results and v1 design notes](docs/proof-of-concept-results.md) record the successful 35-file export and recovery test.

## Local setup

1. In the [Twitch developer console](https://dev.twitch.tv/console/apps), register an application with a unique descriptive name and **Public** client type. Add exactly `http://localhost:5173/auth/callback` as the OAuth redirect URL. Choose the closest broadcaster tools category or Other. Twitch requires a verified email and 2FA. [Registration guide](https://dev.twitch.tv/docs/authentication/register-app/) · [Browser PKCE](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/)
2. Under Manage, copy the public Client ID. Paste it into the local app or set `VITE_TWITCH_CLIENT_ID` in an ignored `.env.local` file before starting Vite. Never supply a secret or token.
3. With Node 24 and npm, run `npm ci` and `npm run dev`. Open [localhost:5173](http://localhost:5173/) using that exact hostname. The port is fixed to match the callback.
4. Sign in with Twitch. The [channel:manage:clips permission](https://dev.twitch.tv/docs/authentication/scopes/) also grants clip creation from VODs. This app only reads channel data and requests temporary links. Authorization state and the PKCE verifier use session storage during the redirect. Session tokens and the library live in memory. Reloading ends the local session. To revoke the grant, disconnect the application in [Twitch Connections](https://www.twitch.tv/settings/connections).

## Live trial

- Start with one clip with a known portrait variant. Choose **Both formats** and **Review export**. Check availability against the dashboard. Use an empty folder and keep the tab open. Browser-managed downloads may require permission. Where available, **Choose folder** writes to a directory you grant access to.
- If **Choose folder** is unavailable, expand **How to temporarily change your download folder** under **Download destination**. The browser setting applies to other downloads too. Restore the original folder and prompt settings once the last download finishes.
- Download the two videos. Read the reported resolution, duration, size, content type and visible headers. If the browser blocks media access, check the direct Twitch file manually. A failed fetch alone cannot distinguish CORS from network failure. Keep signed links private.
- Use **Compare dashboard file** with the corresponding file manually exported from Twitch. Matching SHA-256 values confirm identical bytes. A mismatch alone does not establish a quality difference. Compare frame rate and audio separately if needed.
- Return to the library, select a range or all matching clips, review and start. If the screenshot inventory still applies, 23 clips should yield three link lookups, 35 files and 11 unavailable portraits. Confirm the actual inventory before judging results.
- **Requested** means handed to the browser. **Saved** means a directory write completed. After downloads finish, **Verify folder** matches local file contents against received bytes, including renamed files. No folder contents leave the device. Retry missing items only after confirming the correct folder. An unavailable rendition is never replaced with the other orientation.
- Repeat on Chrome, Edge and Firefox with clean destination folders. Test a canceled download, an interrupted request and a retry. Avoid opening multiple exports concurrently.

## Limits

The proof of concept buffers one clip at a time for local comparison. Large exports and very large individual files need additional testing. The browser may retain recent download buffers temporarily. No persistent queue, token refresh, ZIP creation, backend, analytics, unofficial endpoints or automated dashboard access. Keep the test local. Do not treat the dev server as a production deployment.

## Tests

- `npm test` covers range splitting, partial scans, orientation availability, filenames and folder verification.
- `npm run build` type-checks and bundles the app.
- `npx playwright install firefox` installs the matched Firefox test browser. `npm run test:e2e` also uses installed Chrome and Edge. The tests intercept Twitch requests and use synthetic files. They cannot establish real CDN access, video quality or user-profile download permissions.

See the [feasibility assessment](docs/feasibility.md) for API limits and policy considerations.
