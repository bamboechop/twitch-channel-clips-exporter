import { expect, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'

export async function mockAuth(page: Page, outcome = 'success') {
  let client = '',
    challenge = ''
  if (outcome === 'expired')
    await page.addInitScript(() => {
      if (location.pathname !== '/auth/callback') return
      const key = 'channel-clips.pkce'
      const p = JSON.parse(sessionStorage.getItem(key)!)
      p.time -= 700000
      sessionStorage.setItem(key, JSON.stringify(p))
    })
  await page.route('https://id.twitch.tv/oauth2/authorize?**', async (route) => {
    const params = new URL(route.request().url()).searchParams
    challenge = params.get('code_challenge')!
    client = params.get('client_id')!
    expect(params.get('scope')).toBe('channel:manage:clips')
    expect(params.get('code_challenge_method')).toBe('S256')
    const state = outcome === 'invalid' ? 'wrong' : params.get('state')
    await route.fulfill({
      status: 302,
      headers: {
        location:
          params.get('redirect_uri') +
          '?state=' +
          state +
          (outcome === 'declined' ? '&error=access_denied' : '&code=sample'),
      },
    })
  })
  await page.route('https://id.twitch.tv/oauth2/token', (r) => {
    const params = new URLSearchParams(r.request().postData()!)
    expect(
      createHash('sha256').update(params.get('code_verifier')!).digest('base64url') === challenge,
    ).toBe(true)
    return r.fulfill({
      json: { access_token: 'sample', refresh_token: 'sample', expires_in: 3600 },
    })
  })
  await page.route('https://id.twitch.tv/oauth2/validate', (r) =>
    r.fulfill({
      json: {
        client_id: client,
        user_id: 'owner',
        login: 'Streamer',
        scopes: ['channel:manage:clips'],
      },
    }),
  )
}
