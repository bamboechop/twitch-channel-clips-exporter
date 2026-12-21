# ClipCrate and Twitch policy

Reviewed 21 December 2026. This is a feasibility assessment of a broadcaster exporting clips from their own channel. A public deployment still needs a privacy review of its actual configuration.

## What Twitch supports

**Use Helix for exports.** Twitch explicitly introduced the endpoint for developers exporting files on behalf of authenticated broadcasters or editors. The current reference allows up to ten IDs per call and 100 requests per minute. A user choosing 23 clips can therefore trigger three lookup requests. Pace the resulting transfers too. The dashboard limit shown in the screenshots applies to a different interface. [Twitch’s announcement](https://discuss.dev.twitch.com/t/get-clips-download-twitch-api-endpoint-now-available-in-open-beta/64334) · [Clips API](https://dev.twitch.tv/docs/api/reference/clips#get-clips-download) · [Developer Services Agreement, IV][dsa]

**Restrict the account.** Use the validated user ID for both `broadcaster_id` and `editor_id`. Include clips made by viewers on that channel. The clip creator identifies who clipped the moment and does not determine the channel. Reject other broadcasters even if this user edits their channel. [Clips API](https://dev.twitch.tv/docs/api/reference/clips) · [Token validation](https://dev.twitch.tv/docs/authentication/validate-tokens/)

**Explain the actual permission.** Suggested login copy follows.

> Twitch requires permission to manage your channel’s clips so ClipCrate can request download links. This permission also allows creating clips from past broadcasts. ClipCrate only lists your clips and requests downloads you choose.

Request only `channel:manage:clips`. Confirm the file count and destination behavior before starting. [Scope reference](https://dev.twitch.tv/docs/authentication/scopes/) · [Developer Services Agreement, Schedule 1A][dsa]

**Exclude dashboard automation.** The Terms prohibit automated access and bypassing access controls. The developer agreement bars circumventing limits and reverse engineering. Avoid headless clicking, scraping and undocumented endpoints. A change of packaging to a browser extension would still require an authorized data source. [Terms, §10(xi)](https://legal.twitch.com/en/legal/terms-of-service/) · [Developer Services Agreement, limitations and IV][dsa]

## Who keeps what

| Area | Design recommendation and basis |
|---|---|
| Broadcaster’s files | Deliver from Twitch directly to the user. The endpoint authorizes export. Third-party rights in music, footage or likenesses still matter when reusing files. The developer cache rule does not establish a deletion deadline for the broadcaster’s independently held files. [Export announcement](https://discuss.dev.twitch.com/t/get-clips-download-twitch-api-endpoint-now-available-in-open-beta/64334) · [Terms, §8](https://legal.twitch.com/en/legal/terms-of-service/) · [Developer Services Agreement, Schedule 1C–D][dsa] |
| Application cache | Absent written authorization or control of the rights, keep unshared cached Twitch content and API materials at most 24 hours. Honor changes, expirations and deletions. Prefer memory, evict even in long-running tabs and refresh links as needed. Avoid durable queues, hosted archives, redistributing metadata and logging download URLs. [Developer Services Agreement, Schedule 1B–C][dsa] |
| Disconnect and deletion | Purge app-held Twitch data on revocation, narrower permissions, termination or a user or Twitch deletion request. Clear local state at logout. Validate active sessions on launch and hourly. [Developer Services Agreement, VI and Schedule 1C][dsa] · [Validation requirements](https://dev.twitch.tv/docs/authentication/validate-tokens/) |
| Analytics | Default Umami to off. Twitch restricts sharing data, including derived insights and user activity, with third parties without its prior written permission. Tracking requires disclosure and opt-out. Exclude credentials, account identifiers, clip details and signed URLs. Review recipients and deletion support even for aggregate events before enabling. [Developer Services Agreement, VI and Schedule 1A][dsa] |

## Public release checklist

- Publish an accessible privacy notice and contact address. Document processing, recipients, retention and deletion, including hosting logs, thumbnails, OAuth and Twitch embeds. Review Twitch’s broad cookie definition and its Secure, HttpOnly, SameSite and expiry conditions before adding persistence. [Developer Services Agreement, II and Schedule 1A][dsa]
- For an Austrian deployment, assess the legal basis, minimization, transparency and retention of personal data. Evaluate consent before nonessential device storage or access. Load the preview on demand and review what it transmits. The necessity exception depends on the requested service. [GDPR, Arts. 5–6 and 13–14](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/) · [Austrian TKG 2021, §165(3)](https://ogd.ris.bka.gv.at/Dokumente/Bundesnormen/NOR40238623/NOR40238623.html)
- Use the official Twitch clips iframe over HTTPS, specify each host in `parent`, keep the entire player unobscured and provide at least 400 × 300 pixels. Put controls outside the frame. Link to Twitch if space is insufficient. A custom player would require written Twitch permission. [Embed requirements](https://dev.twitch.tv/docs/embed/) · [Clip iframe](https://dev.twitch.tv/docs/embed/video-and-clips/#non-interactive-iframes-for-clips) · [Developer Services Agreement, Schedule 1D][dsa]
- Choose independent branding. Use Twitch descriptively for attribution and compatibility. Avoid adopting Twitch’s marks as a product or domain name, copying its trade dress or implying endorsement. Reconsider using the descriptive repository slug as a public fallback product name. Apply MIT to the project’s own code only. [Trademark guidelines](https://legal.twitch.com/en/legal/trademark/) · [Developer Services Agreement, limitations][dsa]

[dsa]: https://legal.twitch.com/en/legal/developer-agreement/
