export type Format = 'both' | 'landscape' | 'portrait'
export type Preferences = { pageSize: 25 | 50 | 100; sort: 'newest' | 'oldest'; format: Format }
const key = 'channel-clips.preferences.v1'
export function preferences(): Preferences {
  const fallback: Preferences = { pageSize: 25, sort: 'newest', format: 'both' }
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return {
      pageSize: [25, 50, 100].includes(v?.pageSize) ? v.pageSize : fallback.pageSize,
      sort: v?.sort === 'oldest' ? 'oldest' : 'newest',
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
