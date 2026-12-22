import { readFileSync, rmSync } from 'node:fs'
import { env, versions } from 'node:process'
import { parseEnv } from 'node:util'

// Check the production inputs before taking the current site offline.
if (versions.node.split('.')[0] !== '24') throw new Error('Deployment requires Node.js 24.')
if (env.NODE_ENV && env.NODE_ENV !== 'production')
  throw new Error('Unset NODE_ENV before deploying.')

const expected = parseEnv(readFileSync('.env.production.example', 'utf8'))
const configured = parseEnv(readFileSync('.env.production.local', 'utf8'))
for (const key of ['VITE_TWITCH_CLIENT_ID', 'VITE_UMAMI_WEBSITE_ID']) {
  if (!expected[key] || (env[key] ?? configured[key]) !== expected[key]) {
    throw new Error(`Check ${key} in .env.production.local and the shell environment.`)
  }
}

for (const directory of ['dist', 'node_modules']) {
  rmSync(directory, { recursive: true, force: true })
}
