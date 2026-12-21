# Owner runbook for clips.bamboechop.at

Run these commands manually on the German Hetzner VPS after independent review and deployment approval. The existing nginx serves the site directly. No application process or database runs behind it. The owner manages DNS, certificates and server configuration.

## Before the first release

- Confirm the [hosting contract](hosting.md), [privacy decisions](privacy-review.md) and checks below. Keep the site private to testers until ready. Both registrations already exist.
- Use Bash, GNU coreutils, Git with repository read access, Node.js 24, npm, curl and nginx with TLS and MIME types. Use a non-root build account and your normal administrative access for nginx. Set SITE to the full path of a directory writable by the build account. Give the nginx worker read and traversal access to published files and their ancestors only. Check local security policies and symlink restrictions.
- Run one release at a time. Use a dedicated checkout outside any served tree. Keep releases and shared assets on one filesystem. Allow room for previous builds. The following example paths are adjustable. Use a fresh Bash session, set these variables again on each visit and adapt the nginx template to match.

```bash
set -euo pipefail
umask 022
REPO="$HOME/build/channel-clips-exporter"
SITE=/srv/clips
ORIGIN=https://clips.bamboechop.at
node -e 'if (process.versions.node.split(".")[0] !== "24") process.exit(1)'
npm --version
mkdir -p "$SITE/releases" "$SITE/shared/assets" "$(dirname "$REPO")"
```

Clone once. Use a reviewed commit that has reached main. Do not copy a development checkout or any local test output onto the server.

```bash
git clone --branch main https://github.com/bamboechop/twitch-channel-clips-exporter.git "$REPO"
cd "$REPO"
git rev-parse HEAD
```

Check the existing **Channel Clips Exporter** public Twitch client. The same client has `http://localhost:5173/auth/callback` and `https://clips.bamboechop.at/auth/callback` registered. Confirm the dedicated Umami website for `clips.bamboechop.at` has replay and heatmaps off. Use the public HTTPS collection endpoint. Do not paste a dashboard script into the HTML.

Create the following ignored file once inside the checkout after confirming the analytics decision. Use only these public identifiers. If analytics approval is held pending review, omit the second line, rebuild and align the public notice before release. Check for unexpected `.env`, `.env.local`, `.env.production` or shell overrides. Keep credentials out of all Vite inputs.

```bash
cd "$REPO"
test ! -e .env.production.local
cat > .env.production.local <<'ENV'
VITE_TWITCH_CLIENT_ID=o78hox51h5ngemhq4asnaiay1bwx1k
VITE_UMAMI_WEBSITE_ID=aa551f01-44f8-4bba-9ee7-b7fa492077f5
ENV
git check-ignore .env.production.local
cmp .env.production.example .env.production.local
```

## Build and stage each release

Start here for updates after setting the session variables above. Check the printed Git hash against the approved revision. Stop on any mismatch. The block below builds only the current main tip. If it moved since review, wait for review of that tip.

```bash
cd "$REPO"
git fetch origin main
git switch main
git merge --ff-only origin/main
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
test -z "$(git status --porcelain)"
git log -1 --format='%H %s'
```

Run the following separately after review. Adapt the environment comparison and ID checks if intentionally omitting analytics. Installation and build happen entirely outside the active site.

```bash
cd "$REPO"
unset NODE_ENV VITE_TWITCH_CLIENT_ID VITE_UMAMI_WEBSITE_ID
cmp .env.production.example .env.production.local
npm ci
npm run build
test -s dist/index.html
test -s dist/clapperboard.svg
grep -Fq 'o78hox51h5ngemhq4asnaiay1bwx1k' dist/assets/*.js
grep -Fq 'aa551f01-44f8-4bba-9ee7-b7fa492077f5' dist/assets/*.js
REL="$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short=12 HEAD)"
NEXT="$SITE/releases/$REL"
mkdir "$NEXT"
install -m 0644 dist/index.html dist/clapperboard.svg "$NEXT/"
for src in dist/assets/*; do
  name=$(basename "$src")
  [[ "$name" =~ ^[A-Za-z0-9._-]+-[A-Za-z0-9_-]{8,}\.(js|css|svg)$ ]] || exit 1
  dest="$SITE/shared/assets/$name"
  if [[ ! -e "$dest" ]]; then
    install -m 0644 "$src" "$NEXT/.asset"
    ln "$NEXT/.asset" "$dest"
    unlink "$NEXT/.asset"
  fi
  cmp "$src" "$dest"
done
printf 'Staged %s\n' "$NEXT"
```

Each complete asset enters the shared directory via a hard link. Existing hashes must match byte for byte. Never overwrite or sync-delete that directory. A failed stage leaves the current release intact. Leave partial releases inactive and use a new release name on retry. Retain the previous shells and all their referenced assets for rollback and open tabs. Make a separate retention decision before pruning any assets.

## nginx and initial activation

Use [nginx.example.conf](nginx.example.conf) inside the existing `http` context. Adjust both roots, certificate paths, listeners and IPv6 coverage. Check DNS for every published address, certificate name and chain, and the default servers on each socket. Confirm HSTS is appropriate before enabling its one-year policy. Check host-level logging **before** exposing the site. Review [delivery and logging](hosting.md) for early request errors, header inheritance and CSP.

```bash
cd "$REPO"
cat docs/nginx.example.conf
# In an administrative shell, choose the actual include path and edit a new file.
CONF=/etc/nginx/conf.d/clips.bamboechop.at.conf
sudoedit "$CONF"
sudo nginx -t
```

Paste the adapted example in the editor. Use the equivalent privileged commands on systems without sudo. Keep unrelated configuration intact. Validate before reloading. On updates, compare any template changes with the active configuration. Back up the current configuration privately before editing it. A symlink rollback changes only the app.

Run this activation block in the **build shell** with the staged `NEXT`. It records the previous target and atomically renames a temporary symlink in the same directory. Check for stale temporary links after interruptions. Inspect any such links before removing them.

```bash
test -s "$NEXT/index.html"
if [[ -L "$SITE/current" ]]; then
  OLD=$(readlink -e "$SITE/current")
  test -s "$OLD/index.html"
  ln -s "$OLD" "$SITE/.previous-$REL"
  mv -Tf "$SITE/.previous-$REL" "$SITE/previous"
fi
ln -s "$NEXT" "$SITE/.current-$REL"
mv -Tf "$SITE/.current-$REL" "$SITE/current"
readlink -e "$SITE/current"
```

For the first deployment or a configuration change, validate again and reload through the existing service manager or nginx itself. Ordinary content updates require only the symlink change. Check for inherited open file caching that can delay visibility.

```bash
sudo nginx -t && sudo nginx -s reload
```

## Smoke tests before any login

From the build shell, use **only generated markers**. Do not follow redirects or disable TLS validation. Repeat the HTTP checks from outside the VPS for each published address family, comparing response hashes if the local build files are unavailable.

```bash
MARK="clips-probe-$(date -u +%s)"
printf 'Search logs for %s\n' "$MARK"
curl -sSI "http://clips.bamboechop.at/?state=$MARK"
curl -sSI "http://clips.bamboechop.at/auth/callback?code=$MARK"
curl -fsSI "$ORIGIN/"
curl -fsSI "$ORIGIN/index.html"
curl -fsSI "$ORIGIN/clapperboard.svg"
for query in "code=$MARK&state=$MARK" "error=access_denied&state=$MARK" "state=$MARK"; do
  curl -fsS -D /dev/stderr "$ORIGIN/auth/callback?$query" | cmp - "$SITE/current/index.html"
done
for path in /auth/callback/ /assets/missing-12345678.js /.env.local /.git/config /src/main.ts; do
  curl -sSI "$ORIGIN$path?state=$MARK"
done
asset=$(grep -oE '/assets/[A-Za-z0-9._-]+\.js' "$SITE/current/index.html" | head -1)
test -n "$asset"
curl -fsSI "$ORIGIN$asset"
curl -fsS "$ORIGIN$asset" | cmp - "$SITE/shared$asset"
curl -sSi -X OPTIONS https://insights.bamboechop.at/api/send \
  -H "Origin: $ORIGIN" -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

Compare with [Stage B](phase-6-acceptance.md). The last command checks preflight without submitting a pageview. Expect a successful response allowing this origin, POST and Content-Type, or applicable wildcards. Do not paste test results containing real request data elsewhere.

Inspect effective configuration privately with `sudo nginx -T`. Check each local log directory with the following example, adapting paths. Look at rotated files, journal, forwarded logs, alerts, default hosts, diagnostics, backup and provider settings separately. Allow for buffering. A clean grep alone cannot establish log safety.

```bash
sudo grep -rFl -- "$MARK" /var/log/nginx || test "$?" -eq 1
```

If a marker appears, a sink remains unknown, or the callback redirects, stop before login, correct the configuration and repeat. Check the Privacy drawer, links, blocked analytics and storage in clean browser profiles. Complete Stage B before real Twitch testing. Then follow Stages C and D.

## Rollback without rebuilding

For a subsequent deployment, inspect the previous target first. In the build shell with `SITE` set, select the last known good release. The first deployment has no predecessor. If that first launch fails, disable the new vhost through your normal nginx process and revalidate the default host.

```bash
GOOD=$(readlink -e "$SITE/previous")
[[ "$GOOD" == "$SITE"/releases/* ]] || exit 1
test -s "$GOOD/index.html"
printf 'Rollback target %s\n' "$GOOD"
```

After confirming the target, run the switch. Restore any necessary prior nginx configuration separately and validate before reloading. Repeat the smoke tests and confirm that the previous and newer asset URLs still work.

```bash
ln -s "$GOOD" "$SITE/.rollback-$$"
mv -Tf "$SITE/.rollback-$$" "$SITE/current"
curl -fsS "$ORIGIN/" | cmp - "$GOOD/index.html"
```

## Operator confirmations still open

- Confirm actual hosting and Umami logs, diagnostic sinks, retention, access, backups, restoration and deletion. Confirm whether the expected indefinite analytics retention is necessary and defensible.
- Confirm the operator details, contact handling, recipients, processors, legal bases, transfer safeguards and rights procedures. Update the notice to match the verified deployment before public use.
- Resolve [consent and Twitch questions](privacy-review.md) for preferences, visitor counting and opt-out, embed storage, content rights and deletion. If changes are necessary, obtain a product decision first.
- Confirm the public API preflight, dashboard configuration, production CSP, delivery hosts, rollback exercise and real browser results. Record only sanitized evidence.
