import { test, expect, type Page } from '@playwright/test'
import { openLibrary } from './support/library'
import { clip } from './support/clips'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function capture(page: Page, screen: string) {
  const { width, height } = page.viewportSize()!
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Array.from(
            document.querySelectorAll(
              'html,dialog[open],.guide-panel,.library-summary,.session-notice,.filter-fields,.preview-card,.queue-tools,.library-pages',
            ),
          )
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
        ),
      { message: screen + ' at ' + width },
    )
    .toEqual([])
  if (process.env.CAPTURE_RELEASE)
    await page.screenshot({
      path:
        'test-results/phase5/' +
        test.info().project.name +
        '-' +
        width +
        'x' +
        height +
        '-' +
        screen +
        '.png',
      animations: 'disabled',
    })
}

test('help contains focus, recovers from empty search and closes by keyboard and backdrop', async ({
  page,
}) => {
  await page.goto('/')
  const help = button(page, 'How it works')
  await help.focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'How it works' })
  const search = drawer.getByRole('searchbox')
  await expect(search).toBeFocused()
  await expect(drawer.locator('details[open]')).toContainText('channel:manage:clips')
  await page.keyboard.press('Shift+Tab')
  await expect(button(page, 'Close')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(drawer.locator('summary').last()).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Close')).toBeFocused()
  await search.fill('nothing-here')
  await expect(drawer).toContainText('No matching topics')
  await button(page, 'Show all topics').click()
  await expect(search).toBeFocused()
  await search.fill('multiple downloads')
  await expect(drawer.locator('details[open]')).toContainText('Settings')
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
  await help.click()
  await expect(drawer).toBeVisible()
  await expect
    .poll(() => drawer.evaluate((el) => Math.round(el.getBoundingClientRect().right) - innerWidth))
    .toBeLessThanOrEqual(0)
  await page.mouse.click(10, 200)
  await expect(help).toBeFocused()
  await button(page, 'Privacy').click()
  await expect(page.getByRole('dialog')).toContainText('sessionStorage')
  await button(page, 'Close').click()
  await expect(button(page, 'Privacy')).toBeFocused()
})

test('handoffs continue through help, activity stays private and sign-out clears it', async ({
  page,
}) => {
  let release!: () => void
  const downloads: string[] = []
  page.on('download', (download) => downloads.push(download.suggestedFilename()))
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (route) =>
    route.fulfill({
      json: {
        data: [0, 1].map((i) => ({
          clip_id: clip(i).id,
          landscape_download_url: 'https://media.example/private-' + i,
          portrait_download_url: null,
        })),
      },
    }),
  )
  let reads = 0
  await page.route('https://media.example/**', async (route) => {
    reads++
    await gate
    await route.fulfill({ path: 'tests/media/sample.mp4', contentType: 'video/mp4' })
  })
  await openLibrary(page, [clip(0), clip(1)])
  await page.getByLabel('This page').check()
  await button(page, 'Review export').click()
  await button(page, 'Download 2 files').click()
  await expect.poll(() => reads).toBe(1)
  await button(page, 'How it works').click()
  const drawer = page.getByRole('dialog')
  await expect(drawer.locator('details[open]')).toContainText('Where do the files go')
  const search = drawer.getByRole('searchbox')
  await search.fill('pause')
  release()
  await expect(page.locator('.status.Sent')).toHaveCount(2)
  expect(reads).toBe(2)
  await expect.poll(() => downloads.length).toBe(2)
  await expect(search).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, 'How it works')).toBeFocused()
  const notice = page.locator('.session-notice')
  await expect(notice).toContainText('Sent to browser')
  await button(page, 'Activity').click()
  await expect(drawer.getByRole('listitem')).toHaveCount(1)
  await expect(drawer).not.toContainText(/private-|Highlight|https:|mp4/i)
  await page.keyboard.press('Escape')
  await expect(button(page, 'Activity')).toBeFocused()
  await button(page, 'Dismiss message').click()
  await expect(notice).toHaveCount(0)
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0])
  await button(page, 'Sign out').click()
  await drawer.getByRole('button', { name: 'Sign out' }).click()
  await expect(button(page, 'Session activity')).toHaveCount(0)
  await button(page, 'Sign in with Twitch').click()
  await button(page, 'Session activity').click()
  await expect(drawer).toContainText('No activity yet')
})

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 460],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
]) {
  test('release layouts and keyboard recovery at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await capture(page, 'landing')
    await button(page, 'How it works').click()
    const drawer = page.getByRole('dialog')
    await expect(drawer.getByRole('searchbox')).toBeFocused()
    expect(await drawer.evaluate((el) => el.getAnimations().length)).toBe(0)
    await capture(page, 'help')
    await button(page, 'Close').click()
    const rows = Array.from({ length: 31 }, (_, i) =>
      clip(i, {
        title: i === 30 ? 'Übergrößen – déjà vu 🎬 ' + 'Highlight'.repeat(12) : 'Highlight ' + i,
        creator_name: 'Österreich'.repeat(5),
        view_count: 123456789,
      }),
    )
    await page.route('https://api.twitch.tv/helix/clips/downloads?**', (route) =>
      route.fulfill({
        json: {
          data: [
            {
              clip_id: rows[30].id,
              landscape_download_url: 'https://media.example/one',
              portrait_download_url: null,
            },
          ],
        },
      }),
    )
    await page.route('https://media.example/one', (route) =>
      route.fulfill({ path: 'tests/media/sample.mp4', contentType: 'video/mp4' }),
    )
    await openLibrary(page, rows)
    const check = page.getByRole('checkbox', { name: /Select clip:/ }).first()
    await check.check()
    await expect(page.getByLabel('This page')).toHaveJSProperty('indeterminate', true)
    await capture(page, 'library')
    await button(page, 'Filters').click()
    await page.getByLabel('Date range').selectOption('custom')
    await capture(page, 'filters')
    await button(page, 'Close filters').click()
    await page.locator('.gridrow button.clip').first().click()
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('.preview-strip [aria-current=true]')).toHaveAccessibleName(
      /0:40.*Selected/,
    )
    await capture(page, 'preview')
    await page.keyboard.press('Escape')
    await expect(drawer).toHaveCount(0)
    await button(page, 'How it works').click()
    await expect(drawer.locator('details[open]')).toContainText('viewers')
    await page.keyboard.press('Escape')
    await button(page, 'Review export').click()
    await expect(button(page, 'Download 1 file')).toBeEnabled()
    await capture(page, 'review')
    await button(page, 'Download 1 file').click()
    await expect(page.locator('.session-notice')).toBeVisible()
    await capture(page, 'notice')
    await expect
      .poll(() =>
        page.evaluate(() => {
          const box = document.querySelector('.session-notice')!.getBoundingClientRect()
          return Array.from(
            document.querySelectorAll('.guide-panel button,.guide-panel input'),
          ).some((el) => {
            const rect = el.getBoundingClientRect()
            return (
              rect.width &&
              rect.left < box.right &&
              rect.right > box.left &&
              rect.top < box.bottom &&
              rect.bottom > box.top
            )
          })
        }),
      )
      .toBe(false)
    await button(page, 'Activity').click()
    await capture(page, 'activity')
    await page.keyboard.press('Escape')
    await button(page, 'Back to library').click()
    await expect(drawer).toBeVisible()
    await capture(page, 'confirmation')
    await page.keyboard.press('Escape')
    await expect(button(page, 'Back to library')).toBeFocused()
    await button(page, 'Privacy').click()
    await capture(page, 'privacy')
  })
}

test('drops abandoned redirect data and disposes authenticated state before a history restore', async ({
  page,
}) => {
  await page.goto('/')
  await page.evaluate(() => sessionStorage.setItem('channel-clips.pkce', 'abandoned'))
  await page.reload()
  await expect(button(page, 'Sign in with Twitch')).toBeVisible()
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  await openLibrary(page, [clip(1)])
  await page.getByLabel('This page').check()
  await page.evaluate(() => window.dispatchEvent(new Event('offline')))
  await expect(page.locator('.session-notice')).toBeVisible()
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })),
  )
  await expect(button(page, 'Sign in with Twitch')).toBeVisible()
  await expect(page.locator('.session-notice')).toHaveCount(0)
  await button(page, 'Sign in with Twitch').click()
  await expect(page.getByLabel('This page')).not.toBeChecked()
  await button(page, 'Session activity').click()
  await expect(page.getByRole('dialog')).toContainText('No activity yet')
})

test('distinguishes a single loaded clip from a complete inventory', async ({ page }) => {
  await openLibrary(page, [clip(0)], (route) =>
    new URL(route.request().url()).searchParams.has('after')
      ? route.fulfill({ status: 400 })
      : route.fulfill({ json: { data: [clip(0)], pagination: { cursor: 'next' } } }),
  )
  await expect(page.getByRole('alert')).toContainText('1 clip loaded. Scan incomplete.')
  await expect(button(page, 'Select loaded clip')).toBeVisible()
})

test('keeps selection, filters and help reachable at 400% equivalent reflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 240 })
  await openLibrary(
    page,
    Array.from({ length: 80 }, (_, i) => clip(i)),
  )
  await page.getByLabel('This page').check()
  await button(page, 'Filters').click()
  await page.getByLabel('Minimum views').fill('10')
  await page.keyboard.press('Escape')
  await button(page, 'How it works').click()
  await page.getByRole('searchbox', { name: 'Search help' }).fill('offline')
  await page.keyboard.press('Escape')
  await expect(button(page, 'How it works')).toBeFocused()
  await expect(button(page, 'Review export')).toBeEnabled()
  await page.evaluate(() => window.scrollTo(0, 700))
  await capture(page, 'reflow')
  const previous = await page.evaluate(() => scrollY)
  await button(page, 'How it works').evaluate((button) => (button as HTMLButtonElement).click())
  await expect(page.getByRole('searchbox', { name: 'Search help' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate(() => scrollY)).toBe(previous)
})
