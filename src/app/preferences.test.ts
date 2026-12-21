import { expect, afterEach, it, vi } from 'vitest'
import { preferences, savePreferences } from './preferences'
afterEach(() => vi.unstubAllGlobals())
it('writes only versioned preferences and restores them', () => {
  const m = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k),
    setItem: (k: string, v: string) => m.set(k, v),
  })
  savePreferences({ pageSize: 50, sort: 'oldest', format: 'portrait' })
  expect(preferences()).toEqual({ pageSize: 50, sort: 'oldest', format: 'portrait' })
  expect([...m.keys()]).toEqual(['channel-clips.preferences.v1'])
})
it.each(['{', 'null', '{"pageSize":13,"sort":false,"format":"zip"}'])(
  'recovers from invalid preferences',
  (value) => {
    vi.stubGlobal('localStorage', { getItem: () => value })
    expect(preferences()).toEqual({ pageSize: 25, sort: 'newest', format: 'both' })
  },
)
it('works when storage is denied', () => {
  vi.stubGlobal('localStorage', {})
  const prefs = preferences()
  expect(() => savePreferences(prefs)).not.toThrow()
  expect(prefs.pageSize).toBe(25)
})
