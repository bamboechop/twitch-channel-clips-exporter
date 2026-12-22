import { expect, test, type Page } from '@playwright/test'
import { mockAuth } from './support/auth'
import { clip } from './support/clips'
import { openLibrary } from './support/library'

test.use({ locale: 'de-AT' })

async function switchTo(page: Page, language: 'de' | 'en') {
  const name = language === 'de' ? 'Language' : 'Sprache'
  await page.getByRole('combobox', { name, exact: true }).selectOption(language)
  await expect(page.locator('html')).toHaveAttribute('lang', language)
}

async function checkWidths(page: Page) {
  for (const width of [320, 390, 540, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const root = document.documentElement
            return root.scrollWidth - root.clientWidth
          }),
        { message: 'Content fits ' + width + 'px' },
      )
      .toBeLessThanOrEqual(1)
  }
}

test('follows browser language, translates help, privacy and existing errors, and remembers an override', async ({
  page,
}) => {
  await mockAuth(page, 'declined')
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await expect(
    page.getByRole('heading', { name: /Deine Twitch-Clips herunterladen/ }),
  ).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('channel-clips.preferences.v1'))).toBeNull()
  await checkWidths(page)
  await page.getByRole('button', { name: 'So geht’s' }).click()
  await page.getByLabel('Hilfe durchsuchen').fill('Dateinamen')
  await expect(page.getByText('Was passiert bei gleichen Dateinamen?')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Datenschutz' }).click()
  await expect(page.getByRole('link', { name: 'Datenschutzerklärung von Twitch' })).toHaveAttribute(
    'href',
    /privacy-notice/,
  )
  await expect(page.getByText(/manuell gewählte Sprache/)).toBeAttached()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Mit Twitch anmelden' }).click()
  await expect(page.getByText(/Twitch hat keinen Zugriff gewährt/)).toBeVisible()
  await switchTo(page, 'en')
  await expect(page.getByText(/did not grant/)).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Sign in with Twitch' })).toBeVisible()
})

test('retains the selection, transfer and verification when changing language', async ({
  page,
}) => {
  const row = clip(0, {
    title: 'A bilingual clip',
    view_count: 12345,
    created_at: '2025-01-03T12:00:00Z',
  })
  await page.route('https://api.twitch.tv/helix/clips/downloads?**', (r) =>
    r.fulfill({
      json: {
        data: [
          {
            clip_id: row.id,
            landscape_download_url: 'https://media.example/one',
            portrait_download_url: null,
          },
        ],
      },
    }),
  )
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let requests = 0
  await page.route('https://media.example/one', async (r) => {
    requests++
    await gate
    await r.fulfill({ path: 'tests/media/sample.mp4', contentType: 'video/mp4' })
  })
  await openLibrary(page, [row])
  await page.getByLabel('Clip auswählen: A bilingual clip').check()
  await expect(page.getByText('12.345', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('03.01.2025', { exact: true }).first()).toBeVisible()
  await checkWidths(page)
  await page.locator('.clip-grid .item').getByRole('button').click()
  const preview = page.getByRole('dialog', { name: 'Clip-Vorschau' })
  await expect(preview.getByRole('button', { name: /1 von 1 · A bilingual clip/ })).toBeVisible()
  await preview.getByRole('button', { name: 'Vorschau schließen' }).click()
  await page.getByRole('button', { name: 'Filter', exact: true }).click()
  const filters = page.locator('#filter-panel')
  await filters.getByLabel('Zeitraum').selectOption('2025')
  await filters.getByLabel('Monat').selectOption({ label: 'Januar' })
  await switchTo(page, 'en')
  await expect(filters.getByLabel('Month')).toHaveValue('2025-01')
  await expect(filters.locator('option:checked').filter({ hasText: 'January' })).toHaveCount(1)
  await expect(page.getByLabel('Select clip: A bilingual clip')).toBeChecked()
  await expect(page.getByText('12,345', { exact: true }).first()).toBeVisible()
  await switchTo(page, 'de')
  await page.getByRole('button', { name: 'Export prüfen' }).click()
  await expect(page.getByText('1 Datei aus 1 Clip')).toBeVisible()
  await expect(page.getByLabel('Hochformat · Nicht verfügbar')).toBeVisible()
  await checkWidths(page)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: '1 Datei herunterladen' }).click()
  try {
    await expect.poll(() => requests).toBe(1)
    await switchTo(page, 'en')
    await expect(page.getByLabel('Landscape · Downloading')).toBeVisible()
  } finally {
    release()
  }
  const download = await pending
  await expect(page.getByLabel('Landscape · Sent to browser')).toBeVisible()
  await switchTo(page, 'de')
  await expect(page.getByLabel('Querformat · An Browser übergeben')).toBeVisible()
  await page.getByLabel('Lokale Datei prüfen').setInputFiles(await download.path())
  await expect(page.getByLabel('Querformat · Geprüft')).toBeVisible()
  expect(requests).toBe(1)
})
