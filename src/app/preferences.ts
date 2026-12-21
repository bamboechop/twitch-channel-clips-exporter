import { readonly, ref } from 'vue'

export type Format = 'both' | 'landscape' | 'portrait'
export const sortLabels = {
  date: ['Oldest', 'Newest'],
  views: ['Fewest views', 'Most views'],
  seconds: ['Shortest', 'Longest'],
  title: ['Title A–Z', 'Title Z–A'],
  creator: ['Creator A–Z', 'Creator Z–A'],
  game: ['Game A–Z', 'Game Z–A'],
}
export type SortKey = keyof typeof sortLabels
export type Sort = `${SortKey}:${0 | 1}` | 'newest' | 'oldest'
export type Preferences = { pageSize: 25 | 50 | 100; sort: Sort; format: Format }
const key = 'channel-clips.preferences.v1'
const sorts = Object.keys(sortLabels).flatMap((field) => [field + ':0', field + ':1'])
export function preferences(): Preferences {
  const fallback: Preferences = { pageSize: 25, sort: 'newest', format: 'both' }
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return {
      pageSize: [25, 50, 100].includes(v?.pageSize) ? v.pageSize : fallback.pageSize,
      sort: [...sorts, 'newest', 'oldest'].includes(v?.sort) ? v.sort : fallback.sort,
      format: ['portrait', 'landscape'].includes(v?.format) ? v.format : 'both',
    }
  } catch {
    return fallback
  }
}
export function savePreferences({ pageSize, sort, format }: Preferences) {
  try {
    localStorage.setItem(key, JSON.stringify({ pageSize, sort, format }))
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
  function update(patch: Partial<Preferences>) {
    prefs.value = { ...prefs.value, ...patch }
    savePreferences(prefs.value)
  }
  return { prefs: readonly(prefs), update }
}
