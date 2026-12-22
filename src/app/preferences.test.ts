import { expect, afterEach, it, vi } from 'vitest'
import { preferences, savePreferences, sortOrder } from './preferences'
afterEach(() => vi.unstubAllGlobals())
it('writes only versioned preferences and restores them', () => {
  const m = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k),
    setItem: (k: string, v: string) => m.set(k, v),
  })
  savePreferences({ pageSize: 50, sort: 'creator:1', format: 'portrait' })
  expect(preferences()).toEqual({ pageSize: 50, sort: 'creator:1', format: 'portrait' })
  expect(sortOrder(preferences().sort)).toEqual({ id: 'creator', desc: true })
  expect([...m.keys()]).toEqual(['channel-clips.preferences.v1'])
})
it('retains the original Phase 1 newest and oldest settings', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => '{"pageSize":100,"sort":"oldest","format":"landscape"}',
  })
  expect(preferences()).toEqual({ pageSize: 100, sort: 'oldest', format: 'landscape' })
  expect(sortOrder(preferences().sort)).toEqual({ id: 'date', desc: false })
  expect(sortOrder('newest')).toEqual({ id: 'date', desc: true })
})
it.each(['{', 'null', '{"pageSize":13,"sort":false,"format":"zip","language":"fr"}'])(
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
