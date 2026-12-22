import { existsSync, readFileSync, rmSync } from 'node:fs'
import { env, versions } from 'node:process'
import { parseEnv } from 'node:util'

// Check the production inputs before taking the current site offline.
if (versions.node.split('.')[0] !== '24') throw new Error('Deployment requires Node.js 24.')
if (env.NODE_ENV && env.NODE_ENV !== 'production')
  throw new Error('Unset NODE_ENV before deploying.')

// No dependencies are installed yet. Read literal IDs in Vite's production precedence order.
const configured = {}
for (const file of ['.env', '.env.local', '.env.production', '.env.production.local']) {
  if (existsSync(file)) Object.assign(configured, parseEnv(readFileSync(file, 'utf8')))
}
const twitch = env.VITE_TWITCH_CLIENT_ID ?? configured.VITE_TWITCH_CLIENT_ID
const umami = env.VITE_UMAMI_WEBSITE_ID ?? configured.VITE_UMAMI_WEBSITE_ID
if (!/^[a-z0-9]+$/i.test(twitch ?? ''))
  throw new Error('Set VITE_TWITCH_CLIENT_ID to your own Twitch client ID before deploying.')
if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(umami ?? ''))
  throw new Error('Set VITE_UMAMI_WEBSITE_ID to your own Umami website UUID before deploying.')

for (const directory of ['dist', 'node_modules']) {
  rmSync(directory, { recursive: true, force: true })
}
