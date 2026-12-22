import { computed } from 'vue'
import { createI18n } from 'vue-i18n'
import en from './en'
import de from './de'

export type Language = 'en' | 'de'

export function detectLanguage(languages: readonly string[]): Language {
  for (const tag of languages) {
    const language = tag.split('-')[0].toLowerCase()
    if (language === 'de' || language === 'en') return language
  }
  return 'en'
}

export const i18n = createI18n({
  legacy: false,
  locale: 'en',
  fallbackLocale: 'en',
  messages: { en, de },
})

export const { t, locale } = i18n.global
export const region = computed(() => (locale.value === 'de' ? 'de-DE' : 'en-GB'))
const integer = computed(() => new Intl.NumberFormat(region.value))
export const number = (value: number) => integer.value.format(value)
export const quantity = (key: string, value: number) => t(key, { n: number(value) }, value)
export const files = (value: number) => quantity('common.files', value)
export const clipsCount = (value: number) => quantity('common.clips', value)

// Services retain their original error text. Resolve it at render time so a language
// change also updates errors already on screen, without displaying raw exceptions.
const errorKeys = new Map(
  Object.entries(en.errors).map(([key, message]) => [message, 'errors.' + key]),
)
export function localizeError(message?: string) {
  return message ? t(errorKeys.get(message) ?? 'errors.connection') : ''
}

export function transfers(done: number, total: number, direct: boolean) {
  return t('common.transfers', {
    current: number(done),
    total: files(total),
    action: direct ? t('common.saved') : t('common.sent'),
  })
}
