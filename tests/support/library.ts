import { expect, type Page, type Route } from '@playwright/test'
import { mockAuth } from './auth'
import type { LibraryClip } from '../../src/library/clips'

export async function openLibrary(
  page: Page,
  rows: LibraryClip[],
  read?: (route: Route) => Promise<void>,
  mockGames = true,
) {
  await mockAuth(page)
  await page.route('https://api.twitch.tv/helix/users?**', (r) =>
    r.fulfill({ json: { data: [{ id: 'owner', created_at: '2024-01-01T00:00:00Z' }] } }),
  )
  await page.route('https://api.twitch.tv/helix/clips?**', (r) => {
    const params = new URL(r.request().url()).searchParams
    expect(params.get('broadcaster_id')).toBe('owner')
    expect(params.get('first')).toBe('100')
    if (read) return read(r)
    const offset = Number(params.get('after') || 0)
    return r.fulfill({
      json: {
        data: rows.slice(offset, offset + 100),
        pagination: { cursor: offset + 100 < rows.length ? String(offset + 100) : undefined },
      },
    })
  })
  if (mockGames)
    await page.route('https://api.twitch.tv/helix/games?**', (r) => {
      const ids = new URL(r.request().url()).searchParams.getAll('id')
      return r.fulfill({
        json: {
          data: [...new Map(rows.map((c) => [c.game_id, c.game])).entries()]
            .filter(([id]) => ids.includes(id))
            .map(([id, name]) => ({ id, name })),
        },
      })
    })
  await page.route('https://clips.twitch.tv/embed?**', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html><body>Mock Twitch player</body></html>' }),
  )
  await page.goto('/?broadcaster_id=ignored')
  await page.getByRole('button', { name: /^(Sign in with Twitch|Mit Twitch anmelden)$/ }).click()
}
