import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const media = await readFile(new URL('./media/sample.mp4', import.meta.url))
async function authorize(page: Page, outcome = 'success') {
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
  await page.route('https://api.twitch.tv/helix/clips?**', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            id: 'one',
            broadcaster_id: 'owner',
            title: 'A viewer highlight',
            creator_name: 'Viewer',
            created_at: '2026-01-01T00:00:00Z',
            duration: 30,
            thumbnail_url: '/clapperboard.svg',
          },
        ],
      },
    }),
  )
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            clip_id: 'one',
            landscape_download_url: 'https://media.example/clip',
            portrait_download_url: null,
          },
        ],
      },
    }),
  )
  await page.route('https://media.example/clip', (r) => {
    expect(r.request().headers().authorization).toBeUndefined()
    return r.fulfill({ body: media, contentType: 'video/mp4' })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in with Twitch' }).click()
}
for (const outcome of ['declined', 'invalid', 'expired'])
  test('handles ' + outcome + ' callback', async ({ page }) => {
    await authorize(page, outcome)
    await expect(page.getByRole('alert').or(page.getByRole('status')).first()).toContainText(
      outcome === 'declined' ? 'did not grant' : 'could not be verified',
    )
    expect(new URL(page.url()).search).toBe('')
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  })
test('select, review, hand off, verify a renamed file and sign out', async ({ page }) => {
  await authorize(page)
  await expect(page.getByRole('button', { name: 'Review export' })).toBeDisabled()
  await page.getByLabel('Select clip').check()
  await page.getByRole('button', { name: 'Review export' }).click()
  await expect(page.getByLabel('Portrait · Unavailable')).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Review export' })).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download MP4' }).click()
  const download = await pending
  const bytes = await readFile((await download.path())!)
  expect(bytes.equals(media)).toBe(true)
  await expect(page.getByText('Sent to browser')).toBeVisible()
  const input = page.getByLabel('Verify local file')
  await input.setInputFiles({
    name: 'wrong.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.alloc(media.length),
  })
  await expect(page.getByText(/File does not match/)).toBeVisible()
  await input.setInputFiles({ name: 'renamed.mp4', mimeType: 'video/mp4', buffer: bytes })
  await expect(page.getByText('Verified', { exact: true })).toBeVisible()
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in with Twitch' })).toBeVisible()
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  await authorize(page)
  await expect(page.getByLabel('Select clip')).not.toBeChecked()
})

test('keeps preferences across reload and starts the next session empty', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await authorize(page)
  await page.getByLabel('Select clip').check()
  await page.getByRole('radio', { name: 'Portrait', exact: true }).check()
  await page.getByRole('button', { name: 'Review export' }).click()
  await expect(page.getByLabel('Portrait · Unavailable')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Download MP4' })).toBeDisabled()
  await page.getByRole('button', { name: 'Back to library' }).click()
  await expect(page.getByLabel('Select clip')).toBeChecked()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in with Twitch' })).toBeVisible()
  await authorize(page)
  await expect(page.getByRole('radio', { name: 'Portrait', exact: true })).toBeChecked()
  await expect(page.getByLabel('Select clip')).not.toBeChecked()
})
