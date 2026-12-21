# Twitch channel clip exporter · feasibility decision

21 December 2026 · Research only · ClipCrate is a provisional name

**Proceed to a small, authenticated browser trial before building the full app.** The official Twitch API supports the central workflow. A streamer can sign in once, select hundreds of their channel's clips, and request download links in batches. The unresolved issue is whether an ordinary web page can reliably save and account for every file across Firefox, Chrome and Edge. No backend, scraping, browser automation or dashboard interaction is needed to obtain links. [Twitch Clips reference](https://dev.twitch.tv/docs/api/reference/clips) · [Twitch OAuth](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/)

**Do not launch under ClipCrate yet.** An existing [ClipCrate product](https://clipcrate.app/) already targets people who save videos. Keep the descriptive repository name while choosing a distinct public identity. See [name, marks and domains](clipcrate-name.md).

## What happens to the 23 clips?

The supplied dashboard shows 23 source clips, 12 portrait versions and a 20-clip selection limit. That is a UI observation. Twitch made its separate download API generally available on 30 October 2025. Twitch explicitly describes exporting clips on behalf of an authenticated broadcaster as an intended use. [Changelog](https://dev.twitch.tv/docs/change-log/) · [Twitch developer announcement](https://discuss.dev.twitch.com/t/get-clips-download-twitch-api-endpoint-now-available-in-open-beta/64334)

| Selected IDs | Minimum link requests | Potential output |
|---:|---:|---|
| 23 | 3, in groups of 10 + 10 + 3 | 23 landscape and 12 portrait files if the API matches the screenshot |
| 300 | 30 | Up to 600 files with both formats selected |
| 5,000 | 500 | Up to 10,000 files, at least five minutes of link-request budget at the stated rate |

These are lookup counts for a single pass. They exclude listing, renewed links, retries and the separate media transfers. Both formats come back in the same response. At the example counts the confirmation should show **35 files and 11 unavailable portraits**, with no substitution. A portrait-only export requests just the 12 available files. The actual live counts remain unverified. [Get Clips Download](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download)

## Recommended architecture

Serve a static HTTPS Vue app from Hetzner. The browser handles OAuth, calls Helix, builds a local index and transfers files directly from Twitch. The host serves app assets and handles the static OAuth return path. No application server, database, video proxy or client-side ZIP creation. Each self-hosted instance needs its own registered Twitch app and callback. Keep analytics off during evaluation. See [policy and launch checks](twitch-policy.md).

1. **Register a Public client.** Use authorization code with PKCE (S256), a fresh verifier, checked random state and an exact registered redirect URI. Twitch specifically supports this for browser JavaScript. Only the public client ID belongs in the build. Do not send OAuth callback parameters to analytics or retain them in server logs. Twitch application names must be unique. [Registration](https://dev.twitch.tv/docs/authentication/register-app/) · [PKCE flow](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/)
2. **Ask only for `channel:manage:clips`.** There is no narrower owner download scope documented. It also permits creating clips from VODs, which must be disclosed even though the exporter would make no such request. No editor, email or `clips:edit` permission is needed. [Scopes](https://dev.twitch.tv/docs/authentication/scopes/) · [Clips](https://dev.twitch.tv/docs/api/reference/clips)
3. **Bind the session to its owner.** Call `GET https://id.twitch.tv/oauth2/validate` at startup for a session, then hourly. Check client ID, user ID and granted scope. Use that ID for both `editor_id` and `broadcaster_id` on downloads. Never accept a channel override. Reject foreign clips and isolate selections by session. Prefer in-memory tokens, reauthorization on return and a single coordinated refresh on expiry. Clear the session on revocation, identity change or loss of permission. [Validation](https://dev.twitch.tv/docs/authentication/validate-tokens/) · [Refresh](https://dev.twitch.tv/docs/authentication/refresh-tokens/) · [Download authorization](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download)
4. **Index the channel.** Use `GET /helix/clips?broadcaster_id=…&first=100` with both date bounds and cursor pagination. This includes clips made by viewers on the channel. Use the authenticated account's creation time from [Get Users](https://dev.twitch.tv/docs/api/reference/users#get-users) as a practical lower bound for all time. Resolve distinct category IDs in batches of up to 100 via [Get Games](https://dev.twitch.tv/docs/api/reference/games#get-games). Retain clips even when the game or VOD has disappeared. [Get Clips](https://dev.twitch.tv/docs/api/reference/clips#get-clips)
5. **Resolve selected files on export intent.** Call `GET /helix/clips/downloads` with the two owner IDs and up to ten repeated `clip_id` parameters. Match by ID. An omitted ID may be missing, inaccessible or from another channel. A null landscape or portrait link means that particular format is unavailable. Neither implies a successful download. Use temporary links promptly, renew stale ones and never log or persist them. No documented fixed lifespan. [Get Clips Download](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download)
6. **Keep a record per clip and format.** A link request, a transfer to the browser and a verified save are different events. Track known failures separately from unconfirmed saves. Retry only the affected items. [Browser findings and tests](browser-feasibility.md)

### How to avoid silently missing clips

Twitch orders channel results by views, limits each page to 100 and documents an approximate ceiling of 1,000 results across pages for a query. Its time bounds are truncated to minutes. Omitting the end when a start is supplied defaults to one week. Twitch explicitly recommends multiple time ranges. [Get Clips](https://dev.twitch.tv/docs/api/reference/clips#get-clips)

- Freeze an upper time bound when a scan starts. Convert inclusive local dates into local midnight through the following midnight, then convert to UTC. Allow a small overlap at minute boundaries and apply exact timestamps locally. Test daylight-saving changes.
- Scan recent windows first. Follow cursors and split dense windows in half well before the approximate ceiling, for example after 800 results. This is a conservative design threshold, not a Twitch rule. Re-query both halves, deduplicate by clip ID and guard against repeated cursors or non-shrinking windows.
- Track coverage by time interval. Mark unresolved API errors, saturated minimum windows or inconsistent pagination as **incomplete**. Offer to retry those intervals. Do not silently advertise a full export. An empty response can also reflect regional unavailability.
- Show provisional counts during scanning. Only enable **Select all matching** for a finished range, or explicitly label an incomplete subset. Freeze the selected IDs at confirmation. View-ranked pagination can shift during a scan and Twitch supplies no snapshot or authoritative total. Even a clean scan cannot prove historical completeness.
- Sort the index by creation time for newest first. Keep selected IDs independent of visible rows, with **Select page**, **Select all matching**, hidden-selection count, review and clear. Deduplicate after overlapping date requests, never by title.

### Limits and recovery

Pace link lookups below **100 requests per minute** and respect Helix's general bucket too. Use remaining/reset headers when visible. Back off on 429 even if the browser cannot read those headers. Use bounded retries with jitter on transient failures. Check authentication on 401, explain permission errors on 403 and correct invalid requests instead of repeating them. Limit simultaneous media transfers independently. A fast API lookup rate says little about video throughput. [Twitch API limits](https://dev.twitch.tv/docs/api/guide/) · [Download limits and errors](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download)

## Requirement assessment

**Supported** means documented data or a straightforward local operation. **Limited** means constraints affect the user experience. **Unverified** needs a live test. **Unsupported** means no suitable facility was found in the documented interface. See also the [browser](browser-feasibility.md) and [policy](twitch-policy.md) analyses.

| Requirement | Assessment | v1 recommendation |
|---|---|---|
| Owner-only sign-in and clip library | Supported | Use PKCE and the validated owner ID. Session-only sign-in initially. |
| Full channel history and date presets | Limited | Scan date windows with a visible coverage status. No arbitrary app cap. |
| Title, views, duration, creator, language, category, dates and featured status | Supported | Local search, sorting and combined filters. AND across categories, OR within a category. Resolve game names separately. |
| Original broadcast and timestamp | Limited | Use video ID and VOD offset where present. Allow unknown values. |
| Upvotes | Unsupported | No vote count in the documented clip data. Omit. |
| Thumbnails, links and modal playback | Supported | Official clip iframe, HTTPS, correct parent per deployment, at least 400 × 300, clear player controls. [Embed reference](https://dev.twitch.tv/docs/embed/video-and-clips/) |
| Page sizes 25/50/100, range selection, review and cross-page selection | Supported | Default to 50. Use stable IDs and an independent selection set. |
| Landscape, portrait, both, single or bulk | Supported | Separate nullable links. Keep the label **Landscape** until source equivalence is verified. |
| Portrait availability filter and confirmation | Limited | No flag on list results. Check selected IDs on export intent. Offer an explicit availability check for matching rows if needed. Unknown and unavailable are different. Avoid generating links while merely browsing. [Twitch rationale](https://discuss.dev.twitch.com/t/get-clips-download-twitch-api-endpoint-now-available-in-open-beta/64334) |
| Twitch ZIP or downloadable metadata file | Unsupported | Individual files. Recommend a new folder before the first download. No archive generation or separate CSV/JSON. |
| Exact dashboard source quality, filename and container | Unverified | Preserve bytes and server name where possible. Compare actual files before promising parity. Fall back to a safe timestamp, title, ID and format. |
| Confirmation, sizes, progress and ETA | Limited | Counts first. Show sizes or byte progress only where measurable. No byte totals in the link response. |
| Observable failures, retries, pause and cancel | Limited | Control pending work and observable transfers. A handed-off browser download has no page-level success callback. |
| Verified saves and skip-existing behavior | Unverified | Test media CORS and user-approved directory writes. Offer optional read-only folder reconciliation where filenames and sizes permit. |
| Persistent queue and login | Limited | Defer persistent storage. Never persist temporary media links. Revisit only after privacy and recovery tests. |
| Firefox, Chrome and Edge | Limited | Equal acceptance tests. Firefox lacks the same directory write picker. Do not downgrade its reliability requirement silently. |
| Static self-hosting, EN/DE, desktop, MIT and CI | Supported in principle | Document a separate Public OAuth registration per deployment. Mobile optional. No builds or dependency tests in this assessment. |
| Undocumented integrations | Unofficial, excluded | No private endpoints, scraping or headless dashboard control. A browser extension using official links remains a separate fallback discussion only if browser delivery fails. |

The metadata assessments above use the [Get Clips and Get Clips Download schemas](https://dev.twitch.tv/docs/api/reference/clips). For the chosen stack, [Vue tooling](https://vuejs.org/guide/scaling-up/tooling.html), [shadcn-vue on Vite](https://www.shadcn-vue.com/docs/installation/vite), [TanStack Table for Vue](https://tanstack.com/table/latest/docs/framework/vue/guide/row-selection) and [TanStack Query for Vue](https://tanstack.com/query/latest/docs/framework/vue/overview) have documented integration paths. Use npm and TypeScript. Query is optional for metadata. Keep queue scheduling explicit and separate from any automatic refetch behavior.

## Evidence and decision before implementation

**Observed on 21 December 2026 at 12:14–12:15 UTC.** Credential-free HTTP OPTIONS checks used the proposed origin `https://clipcrate.bamboechop.at`. All four preflights returned HTTP 200 and `Access-Control-Allow-Origin: *` with the requested methods and headers. Separate unauthenticated GETs on the three GET endpoints returned the expected 401 with the same origin allowance. These are HTTP observations, not a logged-in browser test or evidence of any subdomain deployment.

| Host and path | Method checked | Request headers allowed in test |
|---|---|---|
| api.twitch.tv/helix/clips | GET | Authorization, Client-Id |
| api.twitch.tv/helix/clips/downloads | GET | Authorization, Client-Id |
| id.twitch.tv/oauth2/token | POST | Content-Type |
| id.twitch.tv/oauth2/validate | GET | Authorization |

**Still untested:** authenticated API responses, successful-response rate header visibility, the separate media CDN, file headers, transfer reliability and the dashboard comparison. No Twitch account was accessed and no clips were downloaded.

**Next decision:** authorize a small trial with one registered Public client and the owner's consent. First compare one landscape and one portrait file to their dashboard counterparts, including resolution, frame rate, duration, audio and file identity. Then run the [three-browser acceptance test](browser-feasibility.md) against the full small inventory. Finally verify history splitting on a larger consenting channel. Require a clear report of every expected file, including rejected or canceled saves, and a selective retry that leaves completed files alone. If the browser can only request downloads and cannot reconcile them, stop for a product decision before promising reliable bulk export. A backend would require a separate discussion and would not by itself prove a browser save.
