# Owner runbook for clips.bamboechop.at

Use Bash as your regular deployment user on the German Hetzner VPS. Node.js 24, npm, Git with repository access, curl and nginx are required. The checkout lives at `~/apps/clips.bamboechop.at`. Only its `dist/` directory is public. There is no application service to restart.

## First deployment

The live site already has a checkout, certificate and enabled nginx site. For routine updates skip to [Updates](#updates). For a fresh installation use the existing empty directory or create it. If this is already a checkout, skip the clone and verify the branch and remote before proceeding.

```bash
mkdir -p "$HOME/apps/clips.bamboechop.at"
cd "$HOME/apps/clips.bamboechop.at" &&
  git clone --branch main https://github.com/bamboechop/twitch-channel-clips-exporter.git .
```

Check the shared public Twitch registration for `http://localhost:5173/auth/callback` and `https://clips.bamboechop.at/auth/callback`. Confirm replay and heatmaps are off on the dedicated Umami website. Review the [privacy decisions](privacy-review.md) and [hosting contract](hosting.md). Use only public IDs. Keep the environment file out of Git.

```bash
cd "$HOME/apps/clips.bamboechop.at" &&
  cp -n .env.production.example .env.production.local
```

The example is intentionally blank. Edit the ignored `.env.production.local` on the VPS and supply your own Twitch client ID and Umami website UUID. If you already use `.env`, skip the copy and set the variables there instead. Limit the file to the deployment user with `chmod 600 .env.production.local` (or `chmod 600 .env` if used). Check for stale values in higher-priority files and the shell. Use literal IDs only. Run the update command below for the first build too. Ensure the nginx worker can traverse the parent directories and read the generated files. Print the absolute document root with `realpath dist`.

## Updates

Wait until any active exports finish. Run one deployment at a time from the dedicated, clean `main` checkout tracking `origin/main`. Record the current revision for recovery.

```bash
cd "$HOME/apps/clips.bamboechop.at" &&
  git log -1 --oneline &&
  npm run deploy &&
  git log -1 --oneline
```

The command pulls fast-forward only and checks Node and the production IDs before deleting `dist/` and `node_modules/`. Then `npm ci --include=dev` installs the locked build tools and `npm run build` type-checks and publishes directly to `dist/`. The site is unavailable during installation and rebuilding. A failure after cleanup can leave it offline. Existing tabs may need reloading if older assets disappear.

Verify the output after each build and repeat the smoke tests once nginx is configured.

```bash
test -s dist/index.html &&
  test -s dist/clapperboard.svg &&
  echo "Production files present"
```

## nginx configuration

On the production VPS, `realpath dist` resolves to `/srv/apps/clips.bamboechop.at/dist`. The file in `/etc/nginx/sites-enabled/` is a symlink to `/etc/nginx/sites-available/clips.bamboechop.at`. Edit the existing site in place. Do not install a second copy in `conf.d`. Changes to the [example](nginx.example.conf) need to be applied to nginx separately.

Keep the IPv4 and IPv6 listeners, HTTP/2 and Certbot-managed certificate paths under `/etc/letsencrypt/live/clips.bamboechop.at/`. The example assumes an existing certificate and uses placeholders. On another host, adapt the paths, listeners and document root. Check DNS for every published address, certificate name and chain, and the default servers on each socket. Confirm HSTS is appropriate before enabling its one-year policy. Check host-level logging **before** exposing the site. Review [delivery and logging](hosting.md) for early request errors, header inheritance and CSP.

```bash
cat docs/nginx.example.conf
sudoedit /etc/nginx/sites-available/clips.bamboechop.at
sudo nginx -t && sudo systemctl reload nginx
```

Back up any existing configuration privately before editing it. Reload nginx only for configuration changes. Ordinary updates take effect as soon as the files are rebuilt. Check for inherited open file caching if updates appear delayed.

## Smoke tests before any login

From the build shell, use **only generated markers**. Do not follow redirects or disable TLS validation. Repeat the HTTP checks from outside the VPS for each published address family, comparing response hashes if the local build files are unavailable.

```bash
SITE="$HOME/apps/clips.bamboechop.at/dist"
ORIGIN=https://clips.bamboechop.at
MARK="clips-probe-$(date -u +%s)"
printf 'Search logs for %s\n' "$MARK"
curl -sSI "http://clips.bamboechop.at/?state=$MARK"
curl -sSI "http://clips.bamboechop.at/auth/callback?code=$MARK"
curl -fsSI "$ORIGIN/"
curl -fsSI "$ORIGIN/index.html"
curl -fsSI "$ORIGIN/clapperboard.svg"
for query in "code=$MARK&state=$MARK" "error=access_denied&state=$MARK" "state=$MARK"; do
  curl -fsS -D /dev/stderr "$ORIGIN/auth/callback?$query" | cmp - "$SITE/index.html"
done
for path in /auth/callback/ /assets/missing-12345678.js /.env.local /.git/config /src/main.ts; do
  curl -sSI "$ORIGIN$path?state=$MARK"
done
asset=$(grep -oE '/assets/[A-Za-z0-9._-]+\.js' "$SITE/index.html" | head -1)
test -n "$asset"
curl -fsSI "$ORIGIN$asset"
curl -fsS "$ORIGIN$asset" | cmp - "$SITE$asset"
curl -sSi -X OPTIONS https://insights.bamboechop.at/insight \
  -H "Origin: $ORIGIN" -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

Compare with [production acceptance](phase-6-acceptance.md). The last command checks preflight without submitting a pageview. Expect a successful response allowing this origin, POST and Content-Type, or applicable wildcards. Do not paste test results containing real request data elsewhere.

Inspect effective configuration privately with `sudo nginx -T`. Check each local log directory with the following example, adapting paths. Look at rotated files, journal, forwarded logs, alerts, default hosts, diagnostics, backup and provider settings separately. Allow for buffering. A clean grep alone cannot establish log safety.

```bash
sudo grep -rFl -- "$MARK" /var/log/nginx || test "$?" -eq 1
```

If a marker appears, a sink remains unknown, or the callback redirects, stop before login, correct the configuration and repeat. Check the Privacy drawer, links, blocked analytics and storage in clean browser profiles. Use the [acceptance checklist](phase-6-acceptance.md) to record hosted results.

## Recovery

For a transient installation or build failure, fix the cause and rerun `npm run deploy`. If a bad revision reached main, rebuild the last known good commit locally on the VPS. Use the clean checkout and the full or abbreviated commit hash recorded before the update. Check that the environment file matches that revision. This rebuild also takes the site offline.

```bash
cd "$HOME/apps/clips.bamboechop.at" &&
  git switch --detach GOOD_COMMIT &&
  npm ci --include=dev &&
  npm run build
```

Replace `GOOD_COMMIT` before running the block. Leave the checkout at that revision while testing. Restore any prior nginx configuration separately and repeat the smoke tests. Once the fix is on main, run `git switch main && npm run deploy`. If the first deployment fails, keep the vhost disabled until a successful build.

## Operator confirmations still open

- Confirm actual hosting and Umami logs, diagnostic sinks, retention, access, backups, restoration and deletion. Confirm whether the expected indefinite analytics retention is necessary and defensible.
- Confirm the operator details, contact handling, recipients, processors, legal bases, transfer safeguards and rights procedures. Update the notice to match the verified deployment before public use.
- Resolve [consent and Twitch questions](privacy-review.md) for preferences, visitor counting and opt-out, embed storage, content rights and deletion. If changes are necessary, obtain a product decision first.
- A rollback rehearsal remains unconfirmed. Repeat the hosted checks after changes to nginx, the collector or the Twitch registration. Record only sanitized evidence.
