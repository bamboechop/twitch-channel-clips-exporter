import { expect, test, type Page, type Request } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { openLibrary } from './support/library'
import { clip } from './support/clips'
import { mockAuth } from './support/auth'

const site = 'https://clips.bamboechop.at'
const insights = 'https://insights.bamboechop.at'
const csp = readFileSync('docs/nginx.example.conf', 'utf8').match(
  /Content-Security-Policy "([^"]+)"/,
)![1]

async function privacy(page: Page) {
  const button = page.getByRole('button', { name: 'Privacy' })
  await button.click()
  const drawer = page.getByRole('dialog', { name: 'Privacy' })
  await expect(drawer.getByRole('link', { name: 'legal notice' })).toHaveAttribute(
    'href',
    'https://bamboechop.at/imprint',
  )
  await expect(drawer.getByRole('link', { name: 'info@bamboechop.at' }).first()).toHaveAttribute(
    'href',
    'mailto:info@bamboechop.at',
  )
  await expect(drawer).toContainText('Session replay and heatmaps are off')
  await expect(drawer).toContainText('indefinitely')
  await page.keyboard.press('Escape')
  await expect(button).toBeFocused()
}

test('privacy is available on both sides of sign-in and local builds send no stats', async ({
  page,
}) => {
  const requests: string[] = []
  await page.route(insights + '/**', (r) => {
    requests.push(r.request().url())
    return r.abort()
  })
  await page.goto('/')
  await privacy(page)
  await openLibrary(page, [clip(0)])
  await expect(page.getByLabel('Select clip')).toBeVisible()
  await privacy(page)
  expect(requests).toEqual([])
})

if (process.env.PLAYWRIGHT_PRODUCTION === '1') {
  // Intercept the whole network. Serve only synthetic build files and explicit mocks.
  async function intercept(page: Page) {
    const stats: Request[] = []
    await page.route('**/*', (route) => {
      const request = route.request()
      const { origin, pathname } = new URL(request.url())
      if (origin === insights) stats.push(request)
      if (origin !== site) return route.abort()
      if (pathname === '/' || pathname === '/auth/callback')
        return route.fulfill({
          path: 'test-results/phase6-build/index.html',
          headers: { 'Content-Security-Policy': csp },
        })
      if (/^\/assets\/[\w.-]+$/.test(pathname) || pathname === '/clapperboard.svg')
        return route.fulfill({ path: 'test-results/phase6-build' + pathname })
      return route.abort()
    })
    return stats
  }

  const clipCdn = 'd1ndex63qxojbr.cloudfront.net'
  for (const host of ['clips-media-assets.twitch.tv', clipCdn]) {
    test(`one fixed pageview under CSP, blocked analytics leaves sign-in and export working via ${host}`, async ({
      page,
    }) => {
      await exerciseExport(page, host)
    })
  }

  async function exerciseExport(page: Page, host: string) {
    const stats = await intercept(page)
    const errors: Error[] = []
    page.on('pageerror', (error) => errors.push(error))
    await mockAuth(page, 'success', true)
    await page.route('https://api.twitch.tv/helix/users?**', (r) =>
      r.fulfill({ json: { data: [{ id: 'owner', created_at: '2024-01-01T00:00:00Z' }] } }),
    )
    await page.route('https://api.twitch.tv/helix/clips?**', (r) =>
      r.fulfill({ json: { data: [clip(0)] } }),
    )
    await page.route('https://api.twitch.tv/helix/games?**', (r) =>
      r.fulfill({ json: { data: [] } }),
    )
    await page.route('https://clips.twitch.tv/embed?**', (r) =>
      r.fulfill({ contentType: 'text/html', body: 'Synthetic player' }),
    )
    const media = `https://${host}/video?signature=test`
    await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) =>
      r.fulfill({
        json: {
          data: [
            { clip_id: clip(0).id, landscape_download_url: media, portrait_download_url: null },
          ],
        },
      }),
    )
    await page.route(media, (r) => r.fulfill({ path: 'tests/media/sample.mp4' }))
    await page.goto(site + '/?secret=query#fragment', { referer: 'https://example.org/private' })
    await privacy(page)
    expect(stats).toHaveLength(1)
    const collector = insights + '/insight'
    expect(stats[0].url()).toBe(collector)
    expect(csp.split(/[;\s]+/).filter((source) => source.startsWith(insights))).toEqual([collector])
    expect(stats[0].method()).toBe('POST')
    expect(stats[0].headers().referer).toBeUndefined()
    expect(stats[0].postDataJSON()).toEqual({
      type: 'event',
      payload: {
        hostname: 'clips.bamboechop.at',
        url: '/',
        website: '00000000-0000-4000-8000-000000000001',
      },
    })
    await page.getByRole('button', { name: 'Sign in with Twitch' }).click()
    await page.getByRole('link', { name: 'Return to app' }).click()
    await page.getByLabel('Select clip').check()
    await expect(page).toHaveURL(site + '/')
    await page.locator('.gridrow button.clip').click()
    await expect(page.frameLocator('iframe').getByText('Synthetic player')).toBeVisible()
    await page.getByLabel('Close preview').click()
    await page.getByRole('button', { name: 'Review export' }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download 1 file' }).click()
    await page.getByLabel('Verify local file').setInputFiles(await (await download).path())
    await expect(page.getByLabel('Landscape · Verified')).toBeVisible()
    expect(csp.split(/[;\s]+/).filter((source) => source.includes('cloudfront.net'))).toEqual([
      `https://${clipCdn}`,
    ])
    expect(stats).toHaveLength(1)
    expect(errors).toEqual([])
  }

  for (const outcome of ['declined', 'invalid', 'malformed', 'failed']) {
    test('no pageview for ' + outcome + ' callback after cleanup', async ({ page }) => {
      const stats = await intercept(page)
      await page.addInitScript(() =>
        sessionStorage.setItem(
          'channel-clips.pkce',
          JSON.stringify({ state: 'expected', verifier: 'test', time: Date.now() }),
        ),
      )
      await page.route('https://id.twitch.tv/oauth2/token', (r) => r.fulfill({ status: 503 }))
      const state = outcome === 'invalid' ? 'wrong' : 'expected'
      const query =
        outcome === 'declined' ? 'error=access_denied' : outcome === 'malformed' ? '' : 'code=test'
      await page.goto(site + '/auth/callback?state=' + state + '&' + query)
      await page.getByRole('button', { name: 'Back to start' }).click()
      await expect(page).toHaveURL(site + '/')
      await privacy(page)
      expect(stats).toEqual([])
    })
  }
}
