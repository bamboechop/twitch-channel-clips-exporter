import { afterEach, expect, it } from 'vitest'
import { clipsCount, detectLanguage, files, locale, localizeError, t } from './index'
import en from './en'
import de from './de'

afterEach(() => {
  locale.value = 'en'
})

it('uses the first supported browser language and falls back to English', () => {
  expect(detectLanguage(['fr', 'de-AT', 'en'])).toBe('de')
  expect(detectLanguage(['en-GB', 'de-DE'])).toBe('en')
  expect(detectLanguage(['de-CH'])).toBe('de')
  expect(detectLanguage(['fr'])).toBe('en')
  expect(detectLanguage([])).toBe('en')
})

it('keeps the placeholders and plural forms in sync and resolves every message', () => {
  const args = (message: string) =>
    message.split('|').map((form) => (form.match(/\{\w+\}/g) ?? []).sort())
  for (const section of Object.keys(en) as (keyof typeof en)[]) {
    const german: Record<string, string> = de[section]
    for (const [id, message] of Object.entries(en[section])) {
      const key = section + '.' + id
      expect(args(german[id]), key).toEqual(args(message))
      for (const lang of ['en', 'de'] as const) {
        locale.value = lang
        const text = lang === 'de' ? german[id] : message
        const params = Object.fromEntries(
          [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => [name, name]),
        )
        for (const n of [1, 2]) {
          const forms = text.split('|')
          expect(t(key, params, n), key).toBe(
            (forms[n - 1] ?? forms[0]).trim().replace(/\{(\w+)\}/g, '$1'),
          )
        }
      }
    }
  }
})

it('formats counts and translates existing errors without displaying raw exceptions', () => {
  expect(files(1)).toBe('1 file')
  expect(clipsCount(12345)).toBe('12,345 clips')
  locale.value = 'de'
  expect(files(0)).toBe('0 Dateien')
  expect(files(1)).toBe('1 Datei')
  expect(clipsCount(12345)).toBe('12.345 Clips')
  expect(localizeError(en.errors.denied)).toBe(de.errors.denied)
  expect(localizeError('private exception')).toBe(de.errors.connection)
})
