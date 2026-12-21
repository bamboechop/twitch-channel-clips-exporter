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
    let moved = new Set<string>()
    window.addEventListener('move-files', (event) => {
      moved = new Set((event as CustomEvent<string[]>).detail)
    })
    const folder = {
      name: 'Highlights',
      async *values() {
        for (const [name, file] of files)
          if (!moved.has(name)) yield { kind: 'file', getFile: async () => file }
      },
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
async function recheckWithout(page: Page, ...names: string[]) {
  await page.evaluate(
    (files) => window.dispatchEvent(new CustomEvent('move-files', { detail: files })),
    names,
  )
  await button(page, 'Recheck folder').click()
}
async function verifiedFolder(page: Page) {
  await mockFolder(page)
  const run = await fixture(page, 3)
  await button(page, 'Landscape').click()
  await button(page, 'Review export').click()
  await button(page, 'Choose folder').click()
  await button(page, 'Download 3 files').click()
  await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
  return run
}
for (const response of ['null URL', 'omitted clip']) {
  test(
    'restoring a verified copy clears only its own availability issue — ' + response,
    async ({ page }) => {
      const { requests } = await verifiedFolder(page)
      await recheckWithout(page, 'Highlight.mp4')
      await expect(page.locator('.status.Missing')).toHaveCount(1)
      await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) => {
        const clip_id = new URL(r.request().url()).searchParams.get('clip_id')
        return r.fulfill({
          json: {
            data: response === 'null URL' ? [{ clip_id, landscape_download_url: null }] : [],
          },
        })
      })
      await button(page, 'Retry 1 missing file').click()
      await button(page, 'Retry downloads').click()
      const unavailable = response === 'null URL' ? 'Unavailable' : 'Could not check'
      await expect(page.getByLabel('Landscape · ' + unavailable)).toHaveCount(1)
      if (response === 'omitted clip') await expect(button(page, 'Retry 1 check')).toBeEnabled()
      expect(await protectedTab(page)).toBe(true)

      // Restore the affected file while a different receipt is genuinely missing.
      await recheckWithout(page, 'Highlight (1).mp4')
      await expect(button(page, 'Retry 1 missing file')).toBeEnabled()
      await expect(page.locator('.status.Verified')).toHaveCount(2)
      await expect(page.locator('.status.Missing')).toHaveCount(1)
      await expect(page.getByRole('heading', { name: '1 file missing' })).toBeVisible()
      await expect(button(page, 'Retry 1 check')).toHaveCount(0)
      expect(await protectedTab(page)).toBe(true)
      await button(page, 'Back to library').click()
      await button(page, 'Keep progress').click()

      await recheckWithout(page)
      await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
      await expect(page.locator('.status.Verified')).toHaveCount(3)
      await expect(
        page.getByRole('button', { name: /^(Retry|Download|Finish verification)/ }),
      ).toHaveCount(0)
      await expect(page.getByRole('alert')).toHaveCount(0)
      expect(requests).toHaveLength(3)
      expect(await protectedTab(page)).toBe(false)
      await button(page, 'Back to library').click()
      await expect(button(page, 'Review export')).toBeFocused()
    },
  )
}
for (const count of [1, 2]) {
  test(
    'canceling a selective retry separates batch and overall progress — ' + count,
    async ({ page }) => {
      const { requests } = await verifiedFolder(page)
      await recheckWithout(page, ...['Highlight.mp4', 'Highlight (1).mp4'].slice(0, count))
      const held = await holdMedia(page, count)
      await button(page, count === 1 ? 'Retry 1 missing file' : 'Retry 2 missing files').click()
      await button(page, 'Retry downloads').click()
      await held.active
      const dialog = page.getByRole('dialog')
      const card = page.locator('.guide-card')
      const summary = (count === 1 ? '0 of 1 file' : '1 of 2 files') + ' processed in this batch'
      await expect(card).toContainText(summary)
      try {
        await button(page, 'Cancel').click()
        const progress = dialog.getByRole('progressbar')
        await expect(progress).toHaveAttribute('value', String(count - 1))
        await expect(progress).toHaveAttribute('max', String(count))
        await expect(progress).toHaveAccessibleName('Current batch')
        await expect(dialog).toContainText('This batch')
        await expect(dialog).toContainText(count - 1 + ' of ' + count + ' processed')
        await expect(dialog).toContainText('1 remaining')
        await expect(dialog).toContainText('Overall')
        await expect(dialog).toContainText('3 of 3 files saved')
        await expect(dialog).toContainText(3 - count + ' verified')
        await captureRecovery(page, 'retry-cancel-' + count)
        await button(page, 'Cancel export').click()
        await expect(page.getByRole('heading', { name: 'Export canceled' })).toBeVisible()
      } finally {
        held.release()
      }
      await expect(card.locator('.guide-summary')).toHaveText(summary)
      await expect(card).toContainText('Overall')
      await expect(card).toContainText('3 of 3 files saved')
      await expect(card).toContainText(3 - count + ' verified')
      await captureRecovery(page, 'retry-canceled-' + count)
      await button(page, 'Back to library').click()
      await expect(dialog.getByRole('progressbar')).toHaveAttribute('value', String(count - 1))
      await expect(dialog).toContainText('1 remaining')
      await button(page, 'Keep progress').click()
      const next = await holdMedia(page)
      await button(page, 'Download 1 remaining file').click()
      await next.active
      try {
        await expect(card).toContainText('0 of 1 file processed in this batch')
        await button(page, 'Sign out').click()
        await expect(dialog.getByRole('progressbar')).toHaveAttribute('value', '0')
        await expect(dialog.getByRole('progressbar')).toHaveAttribute('max', '1')
        await expect(dialog).toContainText('3 of 3 files saved')
        await button(page, 'Stay signed in').click()
      } finally {
        next.release()
      }
      await expect(page.getByRole('heading', { name: 'Files verified' })).toBeVisible()
      await expect(page.locator('.status.Verified')).toHaveCount(3)
      expect(requests.slice(3)).toEqual([...requests.slice(0, count), requests[count - 1]])
    },
  )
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
  await expect(button(page, 'Choose folder')).toHaveCSS('padding-inline', '10px')
  await button(page, 'Choose folder').click()
  await expect(button(page, 'Download 4 files')).toBeEnabled()
  await button(page, 'Choose folder').click()
  await expect(page.getByRole('alert')).toContainText('Can’t save')
  await expect(button(page, 'Download 4 files')).toBeDisabled()
  await button(page, 'Choose another folder').click()
  await expect(button(page, 'Change folder')).toBeVisible()
  await expect(button(page, 'Change folder')).toHaveCSS('padding-inline', '10px')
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
  await expect(page.locator('.session-notice')).toContainText('Files saved and verified')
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

test('keeps the download controls in place between speed samples and files', async ({ page }) => {
  await page.clock.install()
  await fixture(page, 1)
  await button(page, 'Review export').click()
  await page.evaluate(
    (bytes) => {
      const original = window.fetch
      window.fetch = async (url, options) => {
        if (!String(url).startsWith('https://media.example/')) return original(url, options)
        return new Response(
          new ReadableStream({
            start(controller) {
              window.addEventListener('chunk', () => controller.enqueue(new Uint8Array(bytes)), {
                once: true,
              })
              window.addEventListener('finish', () => controller.close(), { once: true })
            },
          }),
        )
      }
    },
    [...media],
  )
  await button(page, 'Download 2 files').click()
  const speed = page.getByText(/(?:KB|MB)\/s/)
  const positions = async () => {
    const tops = []
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 })
      tops.push(
        await button(page, 'Pause').evaluate((el) => el.getBoundingClientRect().top + scrollY),
      )
    }
    return tops
  }
  await expect(page.getByLabel('Landscape · Downloading')).toBeVisible()
  const initial = await positions()
  await expect(speed).toHaveCount(0)
  // Let the first chunk span the minimum throughput sampling interval.
  await page.clock.fastForward(550)
  await events(page, 'chunk')
  await expect(speed).toBeVisible()
  expect(await positions()).toEqual(initial)
  await events(page, 'finish')
  await expect(page.getByLabel('Portrait · Downloading')).toBeVisible()
  await expect(speed).toHaveCount(0)
  expect(await positions()).toEqual(initial)
  await events(page, 'chunk', 'finish')
  await expect(page.locator('.status.Sent')).toHaveCount(2)
})

async function captureRecovery(page: Page, name: string) {
  if (!process.env.CAPTURE_RECOVERY || test.info().project.name !== 'Chromium') return
  await page.evaluate(() => window.getSelection()?.removeAllRanges())
  await page.mouse.move(1, 1)
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 960 })
    await page.evaluate(() => window.scrollTo(0, 0))
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0)
    await page.screenshot({
      path: 'test-results/phase4/' + name + '-' + width + '.png',
      animations: 'disabled',
    })
  }
}
async function holdMedia(page: Page, n = 1) {
  let release!: () => void, started!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  const active = new Promise<void>((resolve) => {
    started = resolve
  })
  await page.route(
    'https://media.example/**',
    async (route) => {
      if (--n === 0) {
        started()
        await wait
      }
      await route.fallback()
    },
    { times: n },
  )
  return { active, release }
}
async function events(page: Page, ...names: string[]) {
  await page.evaluate((names) => {
    for (const name of names) window.dispatchEvent(new Event(name))
  }, names)
}
async function protectedTab(page: Page) {
  return page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
}

for (const folder of [false, true]) {
  test(
    'discarding a canceled export clears its notice in ' +
      (folder ? 'folder' : 'browser') +
      ' mode',
    async ({ page }) => {
      if (folder) await mockFolder(page)
      await fixture(page, 2)
      await button(page, 'Landscape').click()
      await button(page, 'Review export').click()
      if (folder) await button(page, 'Choose folder').click()
      const transfer = await holdMedia(page)
      await button(page, 'Download 2 files').click()
      await transfer.active
      try {
        await button(page, 'Cancel').click()
        await button(page, 'Cancel export').click()
        const notice = page.locator('.session-notice')
        await expect(notice).toContainText('Canceled. You can continue in this tab.')
        await button(page, 'Back to library').click()
        await button(page, 'Keep progress').click()
        await expect(notice).toContainText('You can continue in this tab.')
        await expect(button(page, 'Download 2 remaining files')).toBeEnabled()
        await button(page, 'Back to library').click()
        await button(page, 'Return to library').click()
        await expect(button(page, 'Review export')).toBeFocused()
        await expect(notice).toHaveCount(0, { timeout: 1000 })
        await button(page, 'Review export').click()
        await expect(button(page, 'Download 2 files')).toBeEnabled()
        await expect(notice).toHaveCount(0)
      } finally {
        transfer.release()
      }
      await button(page, 'Session activity').click()
      await expect(page.getByRole('dialog').getByRole('listitem')).toHaveText([
        'Export was canceled.',
      ])
      await page.keyboard.press('Escape')
      await expect(button(page, 'Session activity')).toBeFocused()
      await expect(page.locator('.session-notice')).toHaveCount(0)
    },
  )
}
test('holds scheduling during confirmation, pauses at 14 and continues only 21 canceled files', async ({
  page,
}) => {
  test.setTimeout(80000)
  const { requests, names } = await fixture(page, 23)
  const media = await holdMedia(page, 14)
  await button(page, 'Review export').click()
  await button(page, 'Download 35 files').click()
  await media.active
  expect(await protectedTab(page)).toBe(true)
  await button(page, 'Cancel').click()
  await expect(button(page, 'Keep downloading')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Cancel')).toBeFocused()
  await button(page, 'Pause').click()
  await expect(page.getByText('Pausing export')).toBeVisible()
  media.release()
  await expect(page.getByText('Export paused')).toBeVisible()
  await captureRecovery(page, 'paused')
  await button(page, 'Cancel').click()
  await expect(button(page, 'Stay paused')).toBeFocused()
  await expect(page.getByRole('dialog')).toContainText('21 remaining')
  await captureRecovery(page, 'cancel')
  await button(page, 'Stay paused').click()
  await events(page, 'online', 'focus')
  expect(requests.length).toBe(14)
  await button(page, 'Cancel').click()
  await button(page, 'Cancel export').click()
  await expect(page.getByText('Export canceled')).toBeVisible()
  await expect(page.locator('.status.Canceled')).toHaveCount(21)
  await expect(page.locator('.session-notice')).toContainText('Canceled.')
  await captureRecovery(page, 'canceled')
  await button(page, 'Back to library').click()
  await captureRecovery(page, 'return')
  await button(page, 'Keep progress').click()
  await expect(button(page, 'Back to library')).toBeFocused()
  const next = await holdMedia(page)
  await button(page, 'Download 21 remaining files').dblclick()
  await next.active
  await captureRecovery(page, 'continued')
  await button(page, 'Sign out').click()
  await captureRecovery(page, 'signout')
  await button(page, 'Stay signed in').click()
  await expect(button(page, 'Sign out')).toBeFocused()
  next.release()
  await expect(page.locator('.status.Sent')).toHaveCount(35, { timeout: 30000 })
  await expect.poll(() => names.length).toBe(35)
  expect(new Set(requests).size).toBe(35)
  expect(requests).toHaveLength(35)
})
test('browser directory verification stages results, retries just three missing orientations and rechecks all 35', async ({
  page,
}, info) => {
  test.setTimeout(90000)
  const { mkdir, writeFile } = await import('node:fs/promises')
  const folder = info.outputPath('fixture')
  await mkdir(folder, { recursive: true })
  const { requests } = await fixture(page, 23)
  await button(page, 'Review export').click()
  await button(page, 'Download 35 files').click()
  await expect(page.locator('.status.Sent')).toHaveCount(35, { timeout: 40000 })
  const finished = page.getByLabel('Browser downloads have finished')
  await expect(button(page, 'Verify folder')).toBeDisabled()
  await finished.check()
  const add = async (n: number) => writeFile(folder + '/renamed (' + n + ').mp4', media)
  for (let i = 0; i < 32; i++) await add(i)
  const select = async (name: string) => {
    const pending = page.waitForEvent('filechooser')
    await button(page, name).click()
    await (await pending).setFiles(folder)
  }
  await select('Verify folder')
  await expect(page.locator('.status.Missing')).toHaveCount(3)
  await expect(page.locator('.session-notice')).toContainText('missing')
  await expect(page.locator('.status.Verified')).toHaveCount(32)
  await captureRecovery(page, 'missing')
  await page.getByLabel('Filter by status').selectOption({ label: 'Missing' })
  await expect(page.locator('.clip-list .item').first()).toContainText('Missing')
  await page.getByLabel('Filter by status').selectOption('all')
  const pending = await holdMedia(page)
  await button(page, 'Retry 3 missing files').click()
  await expect(page.getByRole('dialog')).toContainText('correct folder')
  await button(page, 'Retry downloads').click()
  await pending.active
  await captureRecovery(page, 'retry')
  await button(page, 'Cancel').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('0 of 3 processed')
  await expect(dialog).toContainText('3 remaining')
  await expect(dialog).toContainText('35 of 35 files sent to browser')
  await expect(dialog).toContainText('32 verified')
  await button(page, 'Keep downloading').click()
  pending.release()
  await expect(page.locator('.status.Sent')).toHaveCount(3)
  expect(requests.slice(35)).toEqual(requests.slice(32, 35))
  await expect(finished).not.toBeChecked()
  for (let i = 32; i < 35; i++) await add(i)
  await finished.check()
  await page.evaluate(() => {
    const read = File.prototype.arrayBuffer
    File.prototype.arrayBuffer = async function () {
      File.prototype.arrayBuffer = read
      await new Promise((resolve) => window.addEventListener('read', resolve, { once: true }))
      return read.call(this)
    }
  })
  await select('Recheck folder')
  await expect(button(page, 'Stop checking')).toBeVisible()
  await captureRecovery(page, 'checking')
  await button(page, 'Stop checking').click()
  await events(page, 'read')
  await expect(page.locator('.status.Verified')).toHaveCount(32)
  await finished.check()
  await select('Recheck folder')
  await expect(page.locator('.status.Verified')).toHaveCount(35)
  await expect(page.getByText('35 of 35 files sent to browser')).toBeVisible()
  await captureRecovery(page, 'verified')
  expect(await protectedTab(page)).toBe(false)
  expect(requests).toHaveLength(38)
})

for (const action of ['automatic', 'pause', 'cancel', 'signout', 'leave', 'expiry']) {
  test('offline interruption with ' + action, async ({ page }) => {
    if (action === 'expiry') await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
    const { requests } = await fixture(page, 2)
    const media = await holdMedia(page)
    await button(page, 'Review export').click()
    await button(page, 'Download 4 files').click()
    await media.active
    await events(page, 'offline')
    await expect(page.getByRole('heading', { name: 'Connection lost' })).toBeVisible()
    if (action === 'automatic') await captureRecovery(page, 'offline')
    if (action === 'pause') await button(page, 'Pause').click()
    if (action === 'cancel') {
      await button(page, 'Cancel').click()
      await button(page, 'Cancel export').click()
    }
    if (action === 'signout') {
      await button(page, 'Sign out').click()
      await button(page, 'Stop and sign out').click()
    }
    if (action === 'leave') {
      await expect(page.locator('.session-notice')).toContainText('Connection interrupted.')
      await button(page, 'Back to library').click()
      await button(page, 'Return to library').click()
      await expect(button(page, 'Review export')).toBeFocused()
      await expect(page.locator('.session-notice')).toContainText('Connection interrupted.')
    }
    if (action === 'expiry') {
      await page.clock.fastForward(86401000)
      await expect(page.getByText(/24-hour session ended/)).toBeVisible()
    }
    media.release()
    await events(page, 'online', 'online', 'focus')
    if (action === 'automatic' || action === 'pause') {
      if (action === 'pause') {
        await expect(button(page, 'Resume')).toBeEnabled()
        await button(page, 'Resume').dblclick()
      }
      await expect(page.locator('.status.Sent')).toHaveCount(4)
      expect(requests.slice(1)).toHaveLength(4)
      expect(new Set(requests.slice(1)).size).toBe(4)
    } else {
      if (action === 'cancel')
        await expect(button(page, 'Download 4 remaining files')).toBeEnabled()
      else expect(await protectedTab(page)).toBe(false)
      await expect.poll(() => requests.length).toBe(1)
      await expect(page.locator('.status.Sent')).toHaveCount(0)
    }
  })
}
test('stops on full disk, requires access and explicit continuation and rechecks the original folder', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const files = new Map<string, File>()
    let full = true
    const folder = {
      name: 'Highlights',
      async requestPermission() {
        full = false
        return 'granted'
      },
      async *values() {
        for (const file of files.values()) yield { kind: 'file', getFile: async () => file }
      },
      async getFileHandle(name: string, options?: { create: boolean }) {
        if (!files.has(name)) {
          if (!options?.create) throw new DOMException('Missing', 'NotFoundError')
          files.set(name, new File([], name))
        }
        return {
          getFile: async () => files.get(name),
          createWritable: async () => {
            let data: Blob
            return {
              async write(blob: Blob) {
                if (full && files.size === 2) throw new DOMException('Full', 'QuotaExceededError')
                data = blob
              },
              async close() {
                files.set(name, new File([data], name))
              },
              async abort() {},
            }
          },
        }
      },
    }
    Object.defineProperty(window, 'showDirectoryPicker', { value: async () => folder })
  })
  const { requests, names } = await fixture(page, 2)
  await button(page, 'Review export').click()
  await button(page, 'Choose folder').click()
  await button(page, 'Download 4 files').click()
  await expect(button(page, 'Check folder access')).toBeEnabled()
  await expect(page.locator('.status.Verified')).toHaveCount(1)
  await captureRecovery(page, 'destination')
  await expect(page.locator('.session-notice')).toContainText('free space')
  await button(page, 'Check folder access').click()
  await expect(page.locator('.session-notice')).toContainText('access restored')
  await events(page, 'online', 'focus')
  expect(requests).toHaveLength(2)
  await button(page, 'Download 3 remaining files').click()
  await expect(page.locator('.status.Verified')).toHaveCount(4)
  await button(page, 'Recheck folder').click()
  await expect(page.locator('.status.Verified')).toHaveCount(4)
  expect(requests.slice(2)).not.toContain(requests[0])
  expect(requests).toHaveLength(5)
  expect(names).toHaveLength(0)
})
test('retries one failed portrait without repeating its landscape sibling', async ({ page }) => {
  const { requests } = await fixture(page, 1)
  await page.route('https://media.example/tall-*', (r) => r.fulfill({ status: 400 }), { times: 1 })
  await button(page, 'Review export').click()
  await button(page, 'Download 2 files').click()
  await expect(page.getByLabel('Portrait · Failed')).toBeVisible()
  await expect(page.locator('.session-notice')).toContainText('transfers failed')
  await page.getByRole('button', { name: /Retry portrait/ }).click()
  await expect(page.locator('.status.Sent')).toHaveCount(2)
  await expect(page.locator('.session-notice')).toContainText('Retry sent to browser')
  expect(requests).toEqual(['/clip-0000', '/tall-clip-0000'])
  await expect(page.getByText('2 of 2 files sent to browser')).toBeVisible()
})

test('updates a live cancel dialog after handoff and never schedules through it', async ({
  page,
}) => {
  const { requests } = await fixture(page, 2)
  const media = await holdMedia(page)
  await button(page, 'Review export').click()
  await button(page, 'Download 4 files').click()
  await media.active
  await button(page, 'Cancel').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('4 remaining')
  media.release()
  await expect(dialog).toContainText('1 sent to browser')
  await expect(dialog).toContainText('3 remaining')
  await button(page, 'Cancel export').click()
  await expect(button(page, 'Download 3 remaining files')).toBeEnabled()
  expect(requests).toHaveLength(1)
})
test('late revocation ends a manually paused reconnect without resurrecting progress', async ({
  page,
}) => {
  const { requests } = await fixture(page, 1)
  const media = await holdMedia(page)
  await button(page, 'Review export').click()
  await button(page, 'Download 2 files').click()
  await media.active
  await events(page, 'offline')
  media.release()
  await expect(page.getByRole('heading', { name: 'Connection lost' })).toBeVisible()
  let release!: () => void
  const wait = new Promise<void>((resolve) => {
    release = resolve
  })
  let validations = 0
  await page.route('https://id.twitch.tv/oauth2/validate', async (route) => {
    validations++
    await wait
    await route.fulfill({ status: 401 })
  })
  await events(page, 'online', 'online', 'focus')
  await expect.poll(() => validations).toBe(1)
  await button(page, 'Pause').click()
  await expect(button(page, 'Resume')).toBeEnabled()
  release()
  await expect(page.getByText('Twitch authorization ended. Sign in again.')).toBeVisible()
  expect(await protectedTab(page)).toBe(false)
  expect(requests).toHaveLength(1)
})
