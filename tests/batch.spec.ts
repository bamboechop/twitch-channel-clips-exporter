import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { openLibrary } from './support/library'
import { clip } from './support/clips'
const media = await readFile(new URL('./media/sample.mp4', import.meta.url))
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function capture(page: Page, name: string) {
  if (process.env.CAPTURE_BATCH)
    await page.screenshot({ path: 'test-results/phase3/' + name + '.png', animations: 'disabled' })
}
async function fixture(page: Page, count: number, omit = 0) {
  const batches: string[][] = [],
    requests: string[] = [],
    names: string[] = []
  page.on('download', (d) => names.push(d.suggestedFilename()))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/thumb*.svg', (r) =>
    r.fulfill({
      path: 'src/ui/art/scene' + r.request().url().at(-5) + '.svg',
      contentType: 'image/svg+xml',
    }),
  )
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) => {
    const params = new URL(r.request().url()).searchParams
    expect(params.get('editor_id')).toBe('owner')
    expect(params.get('broadcaster_id')).toBe('owner')
    const ids = params.getAll('clip_id')
    batches.push(ids)
    const data = ids
      .slice(omit)
      .reverse()
      .map((clip_id) => ({
        clip_id,
        landscape_download_url: 'https://media.example/' + clip_id,
        portrait_download_url:
          Number(clip_id.slice(-4)) < 12 ? 'https://media.example/tall-' + clip_id : null,
      }))
    omit = 0
    return r.fulfill({ json: { data } })
  })
  await page.route('https://media.example/**', async (r) => {
    expect(r.request().headers().authorization).toBeUndefined()
    requests.push(new URL(r.request().url()).pathname)
    await r.fulfill({
      body: media,
      contentType: 'video/mp4',
      headers: {
        'Access-Control-Expose-Headers': 'Content-Disposition',
        'Content-Disposition': 'attachment; filename="Highlight.mp4"',
      },
    })
  })
  await openLibrary(
    page,
    Array.from({ length: count }, (_, i) =>
      clip(i, {
        thumbnail_url: '/thumb' + (i % 5) + '.svg',
        title: i < 2 ? 'Opening night' : 'Highlight ' + i,
      }),
    ),
  )
  await page.getByRole('button', { name: /Select all .*matching/ }).click()
  expect(batches).toHaveLength(0)
  return { batches, requests, names }
}
test('reviews 23 clips and hands off exactly 35 individual MP4s independently of list filters', async ({
  page,
  browserName,
}) => {
  test.setTimeout(65000)
  const { batches, requests, names } = await fixture(page, 23)
  for (const format of ['Landscape', 'Portrait', 'Both formats']) {
    await button(page, format).click()
    await expect(
      page.getByText(format === 'Both formats' ? 'Up to 46 files' : 'Up to 23 files'),
    ).toBeVisible()
  }
  await button(page, 'Review export').click()
  const item = page.locator('.clip-list .item').last()
  await expect(item.locator('.ghost').first()).toBeVisible()
  const before = await item.boundingBox()
  await expect(page.getByText('35 files from 23 clips')).toBeVisible()
  expect(await item.boundingBox()).toEqual(before)
  expect(batches.map((b) => b.length)).toEqual([10, 10, 3])
  await expect(page.getByText('11 clips have no portrait version.')).toBeVisible()
  await expect(page.getByLabel('Landscape · Ready')).toHaveCount(23)
  await expect(page.getByLabel('Portrait · Ready')).toHaveCount(12)
  const fan = button(page, 'Keep clip thumbnails spread out')
  const fifth = fan.locator('.clip-scene').nth(4)
  await expect(fifth).toHaveCSS('opacity', '0')
  await fan.hover()
  await expect(fifth).toHaveCSS('opacity', '1')
  await fan.focus()
  await page.keyboard.press('Enter')
  await expect(fan).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await page.getByLabel('Find a clip').focus()
  await page.mouse.move(1, 1)
  await expect(fifth).toHaveCSS('opacity', '0')
  if (browserName === 'firefox')
    await expect(page.locator('.destination')).toContainText('Firefox Settings')
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0)
    const card = await page.locator('.guide-card').boundingBox()
    const list = await page.locator('.guide-details').boundingBox()
    expect(width === 1440 ? card!.x > list!.x : card!.y < list!.y).toBe(true)
    await page.locator('.guide-card h1').focus()
    await page.evaluate(() => window.scrollTo(0, 0))
    await capture(page, browserName + '-' + width)
  }
  await page.getByLabel('Filter by status').selectOption({ label: 'Unavailable' })
  await expect(page.locator('.clip-list .item')).toHaveCount(11)
  await page.getByLabel('Find a clip').fill('Opening')
  await button(page, 'Clear search and filters').click()
  await page.getByLabel('Find a clip').fill('Opening')
  await expect(page.locator('.clip-list .item')).toHaveCount(2)
  await button(page, 'Download 35 files').dblclick()
  await expect(page.getByRole('heading', { name: 'Downloading files' })).toBeVisible()
  await page.getByLabel('Find a clip').clear()
  await capture(page, browserName + '-progress')
  await expect(page.getByText('35 of 35 files sent to browser')).toBeVisible({ timeout: 40000 })
  expect(requests).toHaveLength(35)
  expect(new Set(requests).size).toBe(35)
  await expect.poll(() => names.length).toBe(35)
  expect(new Set(names).size).toBe(35)
  expect(names).toContain('Highlight.mp4')
  await expect(page.locator('.status.Sent')).toHaveCount(35)
  await capture(page, browserName + '-sent')
})
async function holdAdditionalDownload(page: Page, browser: string, folder: boolean) {
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    'https://media.example/**',
    async (route) => {
      await waiting
      await route.fallback()
    },
    { times: 1 },
  )
  const card = page.locator('.guide-card')
  try {
    await button(page, 'Download 1 file').click()
    await expect(card.getByRole('progressbar', { name: 'Current batch' })).toHaveAttribute(
      'aria-valuenow',
      '0',
    )
    await expect(card).toContainText('0 of 1 file processed in this batch')
    await expect(card).toContainText('Overall')
    await expect(card).toContainText(folder ? '2 of 3 files saved' : '2 of 3 files sent to browser')
    await expect(card).toContainText(
      folder ? '2 verified · 0 transfers failed' : '0 verified · 0 transfers failed',
    )
    await expect(page.locator('.guide-steps li').last()).not.toHaveClass(/complete/)
    await expect(card).not.toContainText('Estimated')
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(() => window.scrollTo(0, 0))
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBe(0)
      await capture(page, browser + '-additional-' + (folder ? 'folder-' : 'browser-') + width)
    }
  } finally {
    release()
  }
}
test('keeps hidden selections and requires another start after unresolved checks recover', async ({
  page,
  browserName,
}) => {
  const { batches, requests } = await fixture(page, 3, 1)
  await button(page, 'Landscape').click()
  await page.getByLabel('Search clips').fill('Opening')
  await expect(page.getByText('1 outside current filters')).toBeVisible()
  await button(page, 'Review export').click()
  await expect(page.getByText(/2 of 3 clips checked/)).toBeVisible()
  await button(page, 'Download 2 files').click()
  await expect(page.getByRole('heading', { name: 'Export incomplete' })).toBeVisible()
  await button(page, 'Retry 1 check').click()
  await expect(button(page, 'Download 1 file')).toBeEnabled()
  expect(batches[1]).toEqual([batches[0][0]])
  expect(requests).toHaveLength(2)
  await holdAdditionalDownload(page, browserName, false)
  await expect(page.getByText('3 of 3 files sent to browser')).toBeVisible()
  expect(new Set(requests).size).toBe(3)
  expect(requests).toHaveLength(3)
})
test('replaces a stale landscape link when retrying an omitted portrait field', async ({
  page,
}) => {
  const { requests } = await fixture(page, 1)
  let retry = false
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) => {
    const clip_id = clip(0).id
    const row = retry
      ? {
          clip_id,
          landscape_download_url: null,
          portrait_download_url: 'https://media.example/tall',
        }
      : { clip_id, landscape_download_url: 'https://media.example/stale' }
    retry = true
    return r.fulfill({ json: { data: [row] } })
  })
  await button(page, 'Review export').click()
  await expect(page.getByLabel('Landscape · Ready')).toBeVisible()
  await button(page, 'Retry 1 check').click()
  await expect(page.getByLabel('Portrait · Ready')).toBeVisible()
  await expect(page.getByLabel('Landscape · Unavailable')).toBeVisible()
  await expect(page.getByText('1 file from 1 clip')).toBeVisible()
  expect(requests).toEqual([])
  await button(page, 'Download 1 file').click()
  await expect(page.getByText('1 of 1 file sent to browser')).toBeVisible()
  expect(requests).toEqual(['/tall'])
})

async function mockFolder(page: Page, interruptRead = false) {
  await page.addInitScript((interrupt) => {
    const files = new Map<string, File>()
    const folder = {
      name: 'Highlights',
      async getFileHandle(name: string, options?: { create: boolean }) {
        if (!files.has(name)) {
          if (!options?.create) throw new DOMException('Missing', 'NotFoundError')
          files.set(name, new File([], name))
        }
        return {
          async getFile() {
            const file = files.get(name)!
            // Make validation due between the first and second verification reads.
            if (interrupt && file.size) {
              interrupt = false
              const now = Date.now
              Date.now = () => now() + 3601000
            }
            return file
          },
          async createWritable() {
            let data: Blob
            return {
              async write(blob: Blob) {
                data = blob
              },
              async close() {
                files.set(name, new File([data], name))
              },
            }
          },
        }
      },
    }
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () => folder })
  }, interruptRead)
}
test('shows cumulative saved and verified counts during a second folder batch', async ({
  page,
  browserName,
}) => {
  await mockFolder(page)
  const { requests } = await fixture(page, 3, 1)
  await button(page, 'Landscape').click()
  await button(page, 'Review export').click()
  await button(page, 'Choose folder').click()
  await button(page, 'Download 2 files').click()
  await expect(page.locator('.status.Verified')).toHaveCount(2)
  await button(page, 'Retry 1 check').click()
  await holdAdditionalDownload(page, browserName, true)
  await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
  expect(requests).toHaveLength(3)
})
test('finishes outstanding folder verification after validation recovers with no remaining downloads', async ({
  page,
  browserName,
}) => {
  await mockFolder(page, true)
  const { requests } = await fixture(page, 3)
  await page.route('https://id.twitch.tv/oauth2/token', (r) =>
    r.fulfill({ json: { access_token: 'renewed', refresh_token: 'renewed', expires_in: 3600 } }),
  )
  await page.route('https://id.twitch.tv/oauth2/validate', (r) => r.fulfill({ status: 503 }), {
    times: 1,
  })
  await button(page, 'Landscape').click()
  await button(page, 'Review export').click()
  await button(page, 'Choose folder').click()
  await button(page, 'Download 3 files').click()
  await expect(page.getByText('2 files awaiting verification.')).toBeVisible()
  await expect(page.locator('.status.Verified')).toHaveCount(1)
  await expect(page.getByText('3 of 3 files saved')).toBeVisible()
  await capture(page, browserName + '-pending-verification')
  await button(page, 'Finish verification').click()
  await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
  await expect(page.locator('.status.Verified')).toHaveCount(3)
  await expect(button(page, 'Finish verification')).toHaveCount(0)
  expect(requests).toHaveLength(3)
})
test('shows browser-specific guidance or handles picker dismissal, denial, collisions and verification', async ({
  page,
  browserName,
}) => {
  if (browserName === 'firefox') {
    await fixture(page, 2)
    await button(page, 'Review export').click()
    await expect(button(page, 'Choose folder')).toHaveCount(0)
    const steps = page.locator('.dest-steps')
    for (const text of [
      'Firefox Settings',
      'empty folder',
      'individual save prompts',
      'multiple downloads',
      'Restore your settings',
    ])
      await expect(steps).toContainText(text)
    return
  }
  await page.addInitScript(async (size) => {
    let n = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      value: async () => {
        if (!n++) throw new DOMException('Dismissed', 'AbortError')
        if (n === 2) throw new DOMException('Restricted', 'NotAllowedError')
        const folder = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle('Clips', { create: true })
        const original = await folder.getFileHandle('Highlight.mp4', { create: true })
        const writer = await original.createWritable()
        await writer.write(new Uint8Array(size))
        await writer.close()
        return folder
      },
    })
  }, media.length)
  const { requests } = await fixture(page, 2)
  await button(page, 'Review export').click()
  await button(page, 'Choose folder').click()
  await expect(button(page, 'Download 4 files')).toBeEnabled()
  await button(page, 'Choose folder').click()
  await expect(page.getByRole('alert')).toContainText('Can’t save')
  await expect(button(page, 'Download 4 files')).toBeDisabled()
  await button(page, 'Choose another folder').click()
  await expect(button(page, 'Change folder')).toBeVisible()
  expect(requests).toHaveLength(0)
  await button(page, 'Download 4 files').click()
  await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
  await expect(page.locator('.status.Verified')).toHaveCount(4)
  expect(requests).toHaveLength(4)
  const preserved = await page.evaluate(async () => {
    const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('Clips')
    const original = await (await folder.getFileHandle('Highlight.mp4')).getFile()
    const copy = await (await folder.getFileHandle('Highlight (4).mp4')).getFile()
    return (
      original.size === copy.size &&
      new Uint8Array(await original.arrayBuffer()).every((b) => b === 0)
    )
  })
  expect(preserved).toBe(true)
  await capture(page, 'verified')
})

test('keeps 295 ready files distinct from five unresolved clips in a 300-clip review', async ({
  page,
  browserName,
}) => {
  test.setTimeout(80000)
  const { batches, requests } = await fixture(page, 300, 5)
  await button(page, 'Landscape').click()
  await button(page, 'Review export').click()
  await expect(page.getByText('295 files from 300 clips')).toBeVisible({ timeout: 60000 })
  await expect(page.getByText(/295 of 300 clips checked. 5 checks unresolved/)).toBeVisible()
  await expect(button(page, 'Download 295 files')).toBeEnabled()
  expect(batches).toHaveLength(30)
  expect(requests).toHaveLength(0)
  await capture(page, browserName + '-partial')
  await button(page, 'Retry 5 checks').click()
  await expect(button(page, 'Download 300 files')).toBeEnabled()
  expect(batches[30]).toEqual(batches[0].slice(0, 5))
  expect(requests).toHaveLength(0)
})
test('expiry ends an in-flight batch before any handoff or subsequent request', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  const { names } = await fixture(page, 2)
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  let attempts = 0
  await page.route('https://media.example/**', async (r) => {
    attempts++
    await waiting
    await r.fulfill({ body: media, contentType: 'video/mp4' })
  })
  await button(page, 'Review export').click()
  await button(page, 'Download 4 files').click()
  await expect.poll(() => attempts).toBe(1)
  try {
    await page.clock.fastForward(86401000)
    await expect(page.getByText(/24-hour session ended/)).toBeVisible()
  } finally {
    release()
  }
  await expect(button(page, 'Back to start')).toBeVisible()
  expect(attempts).toBe(1)
  expect(names).toHaveLength(0)
})
