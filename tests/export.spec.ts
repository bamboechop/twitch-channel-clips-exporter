import { test, expect, type Download } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

test('owner sign-in, three lookups, both formats, interrupted fetch and selective recovery', async ({
  page,
  browserName,
}) => {
  const groups: number[] = []
  let challenge = '',
    client = '',
    failed = 0
  const owner = '42'
  const scope = 'channel:manage:clips'
  const clips = Array.from({ length: 23 }, (_, n) => ({
    id: String(n),
    broadcaster_id: owner,
    title: 'Clip ' + n,
    creator_name: 'Viewer',
    created_at: '2025-01-02T12:00:00Z',
    duration: 10,
    view_count: 42,
  }))
  await page.route('https://id.twitch.tv/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.searchParams
    if (url.pathname.endsWith('/authorize')) {
      client = p.get('client_id')!
      expect(client).toBe('samplepublicclient')
      expect(p.get('scope')).toBe(scope)
      expect(p.get('code_challenge_method')).toBe('S256')
      expect(p.get('redirect_uri')).toBe('http://localhost:5173/auth/callback')
      challenge = p.get('code_challenge')!
      await route.fulfill({
        status: 302,
        headers: { location: p.get('redirect_uri') + '?code=test&state=' + p.get('state') },
      })
    } else if (url.pathname.endsWith('/token')) {
      const data = new URLSearchParams(route.request().postData()!)
      expect(data.has('client_secret')).toBe(false)
      expect(createHash('sha256').update(data.get('code_verifier')!).digest('base64url')).toBe(
        challenge,
      )
      await route.fulfill({ json: { access_token: 'mock' } })
    } else
      await route.fulfill({
        json: { client_id: client, login: 'example', scopes: [scope], user_id: owner },
      })
  })
  await page.route('https://api.twitch.tv/**', async (route) => {
    const url = new URL(route.request().url())
    const p = url.searchParams
    if (url.pathname.endsWith('/users'))
      return route.fulfill({ json: { data: [{ created_at: '2010-01-01T00:00:00Z' }] } })
    expect(p.get('broadcaster_id')).toBe(owner)
    if (url.pathname.endsWith('/clips'))
      return route.fulfill({ json: { data: clips, pagination: {} } })
    expect(p.get('editor_id')).toBe(owner)
    const ids = p.getAll('clip_id')
    groups.push(ids.length)
    await route.fulfill({
      json: {
        data: ids
          .map((id) => ({
            clip_id: id,
            landscape_download_url: 'https://mock.invalid/' + id,
            portrait_download_url: Number(id) < 12 ? 'https://mock.invalid/p' + id : null,
          }))
          .reverse(),
      },
    })
  })
  await page.route('https://mock.invalid/**', async (route) => {
    expect(route.request().headers().authorization).toBeUndefined()
    const url = route.request().url()
    if (url.endsWith('/0') && failed++ < 2) return route.fulfill({ status: 503 })
    await route.fulfill({ body: 'mockftyp' + url, contentType: 'video/mp4' })
  })
  await page.goto('/')
  await page.locator('#client').fill('samplepublicclient')
  await page.getByText('Connect with Twitch').click()
  await page.getByText('Select all matching').click()
  await page.getByLabel('Format').selectOption('both')
  await page.getByText('Review export').click()
  await expect(page.getByText('Download 35 files')).toBeVisible()
  const destination = page.getByRole('region', { name: 'Download destination' })
  const choose = destination.getByRole('button', { name: 'Choose folder' })
  const guide = destination.getByText('How to temporarily change your download folder')
  if (browserName === 'firefox') {
    await expect(choose).toHaveCount(0)
    await guide.click()
    await expect(destination.getByText('Save files to')).toBeVisible()
    await expect(destination.getByText(/Restore your previous settings/)).toBeVisible()
  } else {
    await expect(choose).toBeVisible()
    await expect(guide).toHaveCount(0)
  }
  expect(groups).toEqual([10, 10, 3])
  const downloads: Download[] = []
  page.on('download', (d) => downloads.push(d))
  await page.getByText('Download 35 files').click()
  await expect(page.getByText('Retry unfinished')).toBeVisible({ timeout: 60000 })
  await expect(page.getByText(/34 requested/)).toBeVisible()
  await page.getByText('Retry unfinished').click()
  await expect(page.getByText(/35 requested/)).toBeVisible()
  if (browserName === 'firefox') {
    await expect(destination.getByText(/restore them after the last file/)).toBeVisible()
  }
  await expect.poll(() => downloads.length).toBe(35)
  expect(new Set(downloads.map((d) => d.suggestedFilename())).size).toBe(35)
  const dir = test.info().outputPath('downloads')
  await mkdir(dir, { recursive: true })
  for (const d of downloads) await d.saveAs(join(dir, d.suggestedFilename()))
  await page.locator('input[webkitdirectory]').setInputFiles(dir)
  await expect(page.getByText(/35 verified/)).toBeVisible()
  await page.getByText('End session').click()
  await expect(page.locator('#client')).toBeVisible()
})
test('rejects unsolicited callback before token exchange', async ({ page }) => {
  await page.goto('/auth/callback?code=bogus&state=bad')
  await expect(page.getByRole('status')).toContainText('could not be verified')
  expect(new URL(page.url()).search).toBe('')
})
