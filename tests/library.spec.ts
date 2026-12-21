import { test, expect, type Locator, type Page } from '@playwright/test'
import { clip } from './support/clips'
import { openLibrary } from './support/library'
const fixtures = Array.from({ length: 137 }, (_, i) => clip(i))
const rows = (page: Page) => page.locator('.clip-grid .item:not(.placeholder-row)')
const topPages = (page: Page) => page.getByRole('navigation', { name: 'Clip pages', exact: true })
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search clips' })
const pick = (page: Page) => rows(page).getByRole('checkbox')

async function expectVisibleFocus(control: Locator) {
  await expect(control).toBeFocused()
  await expect(control).toBeInViewport({ ratio: 1 })
  expect(
    await control.evaluate((el) => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      return (
        el.matches(':focus-visible') &&
        [top + 2, bottom - 2].every((y) =>
          el.contains(document.elementFromPoint((left + right) / 2, y)),
        )
      )
    }),
  ).toBe(true)
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [768, 460],
  [320, 240],
]) {
  test('keyboard pagination at ' + width + 'x' + height, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openLibrary(page, fixtures.slice(0, 80))
    const bottom = page.getByRole('navigation', { name: 'Clip pages below list' })
    const selection = page.getByLabel('This page')
    const top = topPages(page)
    const short = height <= 550
    await expect(top).toHaveCount(short ? 0 : 1)
    const announcements = page
      .getByRole('status')
      .or(page.locator('[aria-live="polite"], [aria-live="assertive"]'))
      .filter({ hasText: /\d+–\d+ of 80/ })
    async function checkPage(range: string, focus: Locator) {
      await expect(bottom).toContainText(range)
      await expect(announcements).toHaveCount(1)
      await expect(announcements).toHaveText(range)
      await expect(announcements).toBeVisible()
      await expect(announcements).toHaveRole('status')
      await expect(announcements).not.toHaveAttribute('aria-live', 'off')
      await expectVisibleFocus(focus)
    }
    await bottom.getByLabel('Jump to page').focus()
    await page.keyboard.press('Tab')
    await expect(bottom.getByLabel('Next page')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(rows(page)).toHaveCount(25)
    await checkPage('26–50 of 80', selection)
    await page.keyboard.press('Shift+Tab')
    await expectVisibleFocus(
      short ? page.getByLabel('Sort', { exact: true }) : top.getByLabel('Next page'),
    )
    await page.keyboard.press('Tab')
    await expectVisibleFocus(selection)
    await page.keyboard.press('Tab')
    await expectVisibleFocus(page.getByRole('button', { name: /Select all 80 matching/ }))
    await bottom.getByLabel('Previous page').press('Enter')
    await checkPage('1–25 of 80', selection)
    await bottom.getByLabel('Jump to page').press('ArrowDown')
    await checkPage('26–50 of 80', selection)
    await bottom.getByLabel('Clips per page').press('ArrowDown')
    await checkPage('1–50 of 80', selection)
    if (!short) {
      const size = top.getByLabel('Clips per page')
      const jump = top.getByLabel('Jump to page')
      const next = top.getByLabel('Next page')
      const previous = top.getByLabel('Previous page')
      await size.press('ArrowUp')
      await checkPage('1–25 of 80', size)
      await next.press('Enter')
      await checkPage('26–50 of 80', next)
      await page.keyboard.press('Tab')
      await expectVisibleFocus(selection)
      await page.keyboard.press('Shift+Tab')
      await expectVisibleFocus(next)
      await jump.press('ArrowDown')
      await checkPage('51–75 of 80', jump)
      await previous.press('Enter')
      await checkPage('26–50 of 80', previous)
      await previous.press('Enter')
      await checkPage('1–25 of 80', selection)
      await jump.press('End')
      await checkPage('76–80 of 80', jump)
    }
    await search(page).fill('Highlight 012')
    await expect(search(page)).toBeFocused()
    await expect(rows(page)).toHaveCount(1)
    await expect(pick(page)).toHaveAccessibleName('Select clip: Highlight 012')
  })
}

test('selects across pages, keeps hidden selections, and restores the library from review', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let lookups = 0
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) => {
    lookups++
    const id = new URL(r.request().url()).searchParams.get('clip_id')
    expect(id).toBe(clip(136).id)
    return r.fulfill({
      json: { data: [{ clip_id: id, landscape_download_url: null, portrait_download_url: null }] },
    })
  })
  await openLibrary(page, fixtures)
  await expect(page.getByRole('heading', { name: /Clip library 137/ })).toBeVisible()
  await expect(rows(page)).toHaveCount(25)
  await pick(page).first().check()
  await expect(page.getByRole('checkbox', { name: /This page/ })).toHaveJSProperty(
    'indeterminate',
    true,
  )
  await topPages(page).getByRole('button', { name: 'Next page' }).click()
  await expect(topPages(page)).toContainText('26–50 of 137')
  await page.getByRole('checkbox', { name: /This page/ }).check()
  await expect(page.getByText('Up to 52 files')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Review export' })).toBeEnabled()
  await page.getByRole('checkbox', { name: /This page/ }).uncheck()
  await search(page).fill('creator 2')
  await expect(page.getByText('1 outside current filters')).toBeVisible()
  await page.getByRole('button', { name: /Select all.*matching/ }).click()
  await expect(lookups).toBe(0)
  await page.getByRole('button', { name: /Deselect all.*matching/ }).click()
  await search(page).fill('136')
  await page.getByLabel('Sort', { exact: true }).selectOption('views:1')
  await expect(pick(page).first()).toBeChecked()
  await page.getByRole('button', { name: 'Review export' }).click()
  await expect(page.getByRole('heading', { name: 'Review export' })).toBeVisible()
  await page.getByRole('button', { name: 'Back to library' }).click()
  await expect(search(page)).toHaveValue('136')
  await expect(page.getByLabel('Sort', { exact: true })).toHaveValue('views:1')
  await expect(pick(page).first()).toBeChecked()
  await expect(page.getByRole('button', { name: 'Review export' })).toBeFocused()

  await search(page).fill('13')
  await page.getByRole('button', { name: /Selected only 1/ }).click()
  await expect(rows(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Clear all (1)' }).click()
  await expect(page.getByRole('button', { name: /Selected only 0/ })).toBeDisabled()
  await expect.poll(() => rows(page).count()).toBeGreaterThan(1)
  await expect(search(page)).toHaveValue('13')
  await expect(page.getByLabel('Sort', { exact: true })).toHaveValue('views:1')
})

test('filters, expands facets, handles no matches and persists only preferences', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLibrary(page, fixtures)
  await pick(page).first().check()
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const filters = page.getByRole('complementary', { name: 'Filter clips' })
  const game = filters.getByRole('group', { name: 'Game', exact: true })
  await expect(game.getByRole('checkbox')).toHaveCount(5)
  await game.getByRole('button', { name: /Show more/ }).click()
  await expect(game.getByRole('checkbox')).toHaveCount(7)
  await game.getByRole('checkbox').last().check()
  await game.getByRole('button', { name: 'Show less' }).click()
  await expect(game.getByRole('checkbox')).toHaveCount(6)
  await filters.getByLabel('Date range').selectOption('custom')
  await filters.getByLabel('From').fill('2025-02-01')
  await filters.getByLabel('Through').fill('2025-01-01')
  await expect(filters.getByRole('alert')).toContainText('Choose an end date')
  await expect(page.getByRole('heading', { name: 'No clips match your filters' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await expect(pick(page).first()).toBeChecked()
  await filters.getByRole('button', { name: 'Close filters' }).click()
  await topPages(page).getByLabel('Clips per page').selectOption('50')
  await page.getByLabel('Sort', { exact: true }).selectOption('creator:1')
  await page.getByRole('button', { name: 'Landscape', exact: true }).click()
  await search(page).fill('no match')
  await page.reload()
  await page.getByRole('button', { name: 'Sign in with Twitch' }).click()
  await expect(rows(page)).toHaveCount(50)
  await expect(page.getByLabel('Sort', { exact: true })).toHaveValue('creator:1')
  await expect(page.getByRole('button', { name: 'Landscape', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(search(page)).toHaveValue('')
  await expect(pick(page).first()).not.toBeChecked()
})

test('previews across pages, scrolls the filmstrip by wheel and drag, and disposes the player', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLibrary(page, fixtures)
  const trigger = rows(page).last().getByRole('button')
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Clip preview' })
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 112')
  const iframe = dialog.locator('iframe')
  await expect(iframe).toHaveAttribute('src', /clip=clip-0112&parent=localhost/)
  const oldFrame = await iframe.elementHandle()
  await dialog.getByRole('button', { name: 'Next clip' }).click()
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 111')
  expect(await oldFrame?.evaluate((el) => el.isConnected)).toBe(false)
  const strip = dialog.locator('.preview-strip')
  await strip.hover()
  const initialScroll = await strip.evaluate((el) => el.scrollLeft)
  await page.mouse.wheel(0, 270)
  await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(initialScroll)
  const beforeDrag = await strip.evaluate((el) => el.scrollLeft)
  const box = (await strip.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 24)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 150, box.y + 24, { steps: 8 })
  await page.mouse.up()
  await expect.poll(() => strip.evaluate((el) => el.scrollLeft)).toBeGreaterThan(beforeDrag)
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 111')
  await strip.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 112')
  await dialog.getByRole('button', { name: 'Select clip', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(pick(page).last()).toBeChecked()
})

test('keeps the preview snapshot in selected only and opens Twitch on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await openLibrary(page, fixtures.slice(0, 23))
  await pick(page).first().check()
  await pick(page).nth(1).check()
  await page.getByRole('button', { name: /Selected only/ }).click()
  await expect(rows(page)).toHaveCount(2)
  await rows(page).first().getByRole('button').click()
  const dialog = page.getByRole('dialog', { name: 'Clip preview' })
  await expect(dialog.getByRole('link', { name: 'Open on Twitch' })).toBeVisible()
  await expect(dialog.locator('iframe')).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Previous clip' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Selected', exact: true }).click()
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 022')
  await dialog.getByRole('button', { name: 'Next clip' }).click()
  await expect(dialog.getByRole('heading')).toHaveText('Highlight 021')
  await expect(dialog.getByRole('button', { name: 'Next clip' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Close preview' }).click()
  await expect(rows(page)).toHaveCount(1)
  await expect(search(page)).toBeFocused()
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const filters = page.getByRole('dialog', { name: 'Filter clips' })
  await expect(filters).toBeVisible()
  await filters.getByLabel('Minimum views').fill('99999')
  await filters.getByRole('button', { name: 'Show 0 clips' }).click()
  await expect(page.getByRole('heading', { name: 'No clips match your filters' })).toBeVisible()
  await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
  await page.getByRole('button', { name: /Selected only/ }).click()
  await pick(page).first().focus()
  await page.keyboard.press('Space')
  await expect(search(page)).toBeFocused()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('shows skeletons, retains partial clips and retries the remaining interval', async ({
  page,
}) => {
  let release!: () => void
  const pause = new Promise<void>((complete) => {
    release = complete
  })
  let fail = true
  await openLibrary(page, fixtures, async (r) => {
    await pause
    const cursor = new URL(r.request().url()).searchParams.get('after')
    if (fail && cursor) return r.fulfill({ status: 400 })
    return r.fulfill({
      json: fail
        ? { data: fixtures.slice(0, 8), pagination: { cursor: 'next' } }
        : { data: fixtures.slice(0, 23) },
    })
  })
  await expect(
    page.getByRole('status', { name: '' }).filter({ hasText: 'Finding your clips' }),
  ).toBeVisible()
  await expect(page.locator('.placeholder-row')).toHaveCount(14)
  release()
  await expect(page.getByRole('alert')).toContainText('8 clips loaded. Scan incomplete.')
  await expect(rows(page)).toHaveCount(8)
  await page.getByRole('button', { name: 'Select all 8 loaded matches' }).click()
  fail = false
  await page.getByRole('button', { name: 'Retry remaining clips' }).click()
  await expect(rows(page)).toHaveCount(23)
  await expect(page.getByRole('button', { name: /Selected only 8/ })).toBeVisible()
})

test('distinguishes an empty channel from a failed scan and cancels pending requests', async ({
  page,
}) => {
  const cases = ['failed', 'empty', 'cancel']
  for (const outcome of cases) {
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    let release!: () => void
    const pause = new Promise<void>((done) => {
      release = done
    })
    await openLibrary(page, [], async (r) => {
      if (outcome === 'cancel') await pause
      if (outcome === 'failed') return r.fulfill({ status: 400 })
      return r.fulfill({ json: { data: [] } })
    })
    if (outcome === 'failed')
      await expect(page.getByRole('heading', { name: 'Could not load clips' })).toBeVisible()
    if (outcome === 'empty')
      await expect(
        page.getByRole('heading', { name: 'No clips on this channel yet' }),
      ).toBeVisible()
    if (outcome === 'cancel') {
      await page.getByRole('button', { name: 'Cancel and sign out' }).click()
      release()
      await expect(page.getByRole('heading', { name: /Download your/ })).toBeVisible()
    }
  }
})

test('groups unknown games and keeps the selected game filter when names recover', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  let clipReads = 0
  let gamesFail = true
  await page.route('https://api.twitch.tv/helix/games?**', (r) =>
    gamesFail
      ? r.fulfill({ status: 400 })
      : r.fulfill({ json: { data: [{ id: 'game-0', name: 'Recovered game' }] } }),
  )
  const fixtures = [clip(0), clip(1)]
  await openLibrary(
    page,
    fixtures,
    (r) => {
      clipReads++
      return r.fulfill({ json: { data: fixtures } })
    },
    false,
  )
  await expect(page.getByText('Some game names could not be loaded.')).toBeVisible()
  await expect(rows(page).getByText('Unknown game', { exact: true })).toHaveCount(2)
  await pick(page).last().check()
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const games = page.getByRole('group', { name: 'Game', exact: true })
  await expect(games.getByRole('checkbox')).toHaveCount(1)
  await games.getByRole('checkbox', { name: 'Unknown game 2' }).check()

  gamesFail = false
  await page.getByRole('button', { name: 'Retry game names' }).click()
  await expect(games.getByRole('checkbox', { name: 'Recovered game 1' })).toBeChecked()
  await expect(games.getByRole('checkbox', { name: 'Unknown game 1' })).toBeChecked()
  await expect(rows(page).getByText('Unknown game', { exact: true })).toHaveCount(1)
  await expect(pick(page).last()).toBeChecked()
  expect(clipReads).toBe(1)
})

test('changing export format preserves the scrolled and filtered library page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openLibrary(page, fixtures)
  await search(page).fill('Highlight')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await page.getByLabel('Minimum views').fill('370')
  await page.getByRole('button', { name: 'Close filters' }).click()
  await page.getByRole('combobox', { name: 'Sort', exact: true }).selectOption('views:1')
  await topPages(page).getByLabel('Jump to page').selectOption('2')
  await expect(topPages(page)).toContainText('26–50 of 100')
  const firstTitle = await rows(page).first().locator('.caption strong').textContent()
  await pick(page).nth(10).check()
  await page.evaluate(() => window.scrollTo(0, 620))
  const scroll = await page.evaluate(() => window.scrollY)
  expect(scroll).toBeGreaterThan(500)

  for (const format of ['Landscape', 'Portrait', 'Both formats']) {
    const option = page.getByRole('button', { name: format, exact: true })
    await option.click()
    await expect(option).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window.scrollY)).toBe(scroll)
    await expect(topPages(page)).toContainText('26–50 of 100')
    await expect(rows(page).first().locator('.caption strong')).toHaveText(firstTitle!)
    await expect(pick(page).nth(10)).toBeChecked()
    await expect(search(page)).toHaveValue('Highlight')
    await expect(page.getByRole('combobox', { name: 'Sort', exact: true })).toHaveValue('views:1')
  }
})

for (const [width, height] of [
  [320, 800],
  [390, 844],
  [1440, 900],
]) {
  test(`keeps the first clip row in place when loading completes at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    let release!: () => void
    const pause = new Promise<void>((complete) => {
      release = complete
    })
    await openLibrary(page, fixtures, async (r) => {
      const cursor = new URL(r.request().url()).searchParams.get('after')
      if (cursor) await pause
      return r.fulfill({
        json: cursor
          ? { data: fixtures.slice(100) }
          : { data: fixtures.slice(0, 100), pagination: { cursor: 'next' } },
      })
    })
    await expect(page.getByRole('status').filter({ hasText: '100 found' })).toBeVisible()
    const skeleton = (await page.locator('.placeholder-row').first().boundingBox())!
    release()
    await expect(rows(page)).toHaveCount(25)
    const loaded = (await rows(page).first().boundingBox())!
    expect(Math.abs(loaded.y - skeleton.y)).toBeLessThan(1)
  })
}

test('keeps the toolbar sticky and restores the current page and scroll after review', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) =>
    r.fulfill({ json: { data: [] } }),
  )
  await openLibrary(page, fixtures)
  await topPages(page).getByLabel('Jump to page').selectOption('2')
  await expect(topPages(page)).toContainText('26–50 of 137')
  await pick(page).nth(10).check()
  await page.evaluate(() => window.scrollTo(0, 620))
  const previousScroll = await page.evaluate(() => window.scrollY)
  expect(previousScroll).toBeGreaterThan(500)
  expect((await search(page).boundingBox())!.y).toBeLessThan(150)
  await page.getByRole('button', { name: 'Review export' }).click()
  await expect(page.getByRole('heading', { name: 'Review export' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.getByRole('button', { name: 'Back to library' }).click()
  await expect(topPages(page)).toContainText('26–50 of 137')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(previousScroll)
  await expect(pick(page).nth(10)).toBeChecked()
})
