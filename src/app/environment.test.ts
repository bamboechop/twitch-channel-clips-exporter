import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { expect, it } from 'vitest'

it.each([
  ['.env.example', ['VITE_TWITCH_CLIENT_ID']],
  ['.env.production.example', ['VITE_TWITCH_CLIENT_ID', 'VITE_UMAMI_WEBSITE_ID']],
] as const)('ships %s with empty configuration only', (file, keys) => {
  const example = parseEnv(readFileSync(file, 'utf8'))
  expect(Object.keys(example).sort()).toEqual([...keys].sort())
  for (const key of keys) expect(example[key] === '', key).toBe(true)
})
