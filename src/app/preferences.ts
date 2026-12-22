import { readonly, ref, watch } from 'vue'
import { detectLanguage, locale, type Language } from '../i18n'

export type Format = 'both' | 'landscape' | 'portrait'
export const sortLabels = {
  date: ['sort.oldest', 'sort.newest'],
  views: ['sort.fewest', 'sort.most'],
  seconds: ['sort.shortest', 'sort.longest'],
  title: ['sort.titleAsc', 'sort.titleDesc'],
  creator: ['sort.creatorAsc', 'sort.creatorDesc'],
  game: ['sort.gameAsc', 'sort.gameDesc'],
}
export type SortKey = keyof typeof sortLabels
export type Sort = `${SortKey}:${0 | 1}` | 'newest' | 'oldest'
export type Preferences = {
  pageSize: 25 | 50 | 100
  sort: Sort
  format: Format
  language?: Language
}
const key = 'channel-clips.preferences.v1'
const sorts = Object.keys(sortLabels).flatMap((field) => [field + ':0', field + ':1'])
export function preferences(): Preferences {
  const fallback: Preferences = { pageSize: 25, sort: 'newest', format: 'both' }
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return {
      ...(v?.language === 'de' || v?.language === 'en' ? { language: v.language } : {}),
      pageSize: [25, 50, 100].includes(v?.pageSize) ? v.pageSize : fallback.pageSize,
      sort: [...sorts, 'newest', 'oldest'].includes(v?.sort) ? v.sort : fallback.sort,
      format: ['portrait', 'landscape'].includes(v?.format) ? v.format : 'both',
    }
  } catch {
    return fallback
  }
}
export function savePreferences({ pageSize, sort, format, language }: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify({ pageSize, sort, format, language }))
  } catch {
    /* Keep current choices in memory. */
  }
}
export function sortOrder(sort: Sort) {
  if (sort === 'newest' || sort === 'oldest')
    return { id: 'date' as const, desc: sort === 'newest' }
  const [id, desc] = sort.split(':')
  return { id: id as SortKey, desc: desc === '1' }
}
export function usePreferences() {
  const prefs = ref(preferences())
  watch(
    () => prefs.value.language,
    (preferred) => {
      locale.value =
        preferred ??
        detectLanguage(navigator.languages.length ? navigator.languages : [navigator.language])
      document.documentElement.lang = locale.value
    },
    { immediate: true, flush: 'sync' },
  )
  function update(patch: Partial<Preferences>) {
    prefs.value = { ...prefs.value, ...patch }
    savePreferences(prefs.value)
  }
  return { prefs: readonly(prefs), update }
}
