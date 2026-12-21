import { describe, expect, it, vi } from 'vitest'
import { clip } from '../../tests/support/clips'
import { resolveGames, scanWindows, type Window } from './inventory'
import type { Clip } from '../library/clips'
import type { TwitchSession } from './session'

const start = Date.UTC(2025, 0, 1)
const minute = 60_000
const signal = () => new AbortController().signal
function mockPages(size: number) {
  const rows = Array.from({ length: size }, (_, i) => clip(i)).reverse()
  return vi.fn(async (window: Window, cursor?: string) => {
    const matches = rows
      .filter(
        (c) => Date.parse(c.created_at) >= window.from && Date.parse(c.created_at) <= window.to,
      )
      .slice(0, 1000)
    const offset = Number(cursor || 0)
    return {
      data: matches.slice(offset, offset + 100),
      cursor: offset + 100 < matches.length ? String(offset + 100) : undefined,
    }
  })
}
describe('channel inventory scan', () => {
  it.each([0, 1, 23, 137, 300, 2400])('retrieves %i unique clips', async (size) => {
    const read = mockPages(size)
    const found = new Set<string>()
    const issues = await scanWindows(
      [{ from: start, to: start + size * minute }],
      read,
      signal(),
      (page) => page.forEach((c) => found.add(c.id)),
    )
    expect(issues).toEqual([])
    expect(found.size).toBe(size)
    if (size === 2400) expect(new Set(read.mock.calls.map(([r]) => r.from)).size).toBeGreaterThan(1)
    if (size === 137) expect(read).toHaveBeenCalledTimes(2)
  })
  it('uses exact local bounds inside rounded Twitch minute endpoints', async () => {
    const read = mockPages(5)
    const found: string[] = []
    await scanWindows([{ from: start + 1, to: start + minute * 2 }], read, signal(), (page) =>
      found.push(...page.map((c) => c.id)),
    )
    expect(found).toEqual([clip(2).id, clip(1).id])
  })
  it('isolates failed windows and retries only their bounds', async () => {
    const read = mockPages(1400)
    const boundary = start + 700 * minute
    let broken = true
    const fetch = vi.fn(async (range: Window, cursor?: string) => {
      if (range.to === boundary && broken) throw Error('temporary error')
      return read(range, cursor)
    })
    const found = new Set<string>()
    const collect = (page: Clip[]) => page.forEach((c) => found.add(c.id))
    const issues = await scanWindows(
      [{ from: start, to: start + 1399 * minute }],
      fetch,
      signal(),
      collect,
    )
    expect(issues).toEqual([{ from: start, to: boundary - 1, message: expect.any(String) }])
    expect(found.size).toBeLessThan(1400)
    broken = false
    fetch.mockClear()
    expect(await scanWindows(issues, fetch, signal(), collect)).toEqual([])
    expect(fetch.mock.calls.every(([range]) => range.to === boundary)).toBe(true)
    expect(found.size).toBe(1400)
  })
  it('marks repeated cursors, endlessly advancing empty pages and dense minutes unresolved', async () => {
    let calls = 0
    const cases = [
      { read: async () => ({ data: [clip(0)], cursor: 'repeat' }), expected: 'repeated' },
      { read: async () => ({ data: [], cursor: String(++calls) }), expected: 'inconsistent' },
      {
        read: async () => ({ data: Array.from({ length: 800 }, () => clip(0)) }),
        expected: 'Too many',
      },
    ]
    for (const { read, expected } of cases) {
      const result = await scanWindows([{ from: start, to: start + 1 }], read, signal(), () => {})
      expect(result[0].message).toContain(expected)
    }
  })
  it('ignores a page returned after cancellation', async () => {
    const controller = new AbortController()
    const collect = vi.fn()
    const pending = scanWindows(
      [{ from: start, to: start + 1 }],
      async () => {
        controller.abort()
        return { data: [clip(0)] }
      },
      controller.signal,
      collect,
    )
    await expect(pending).rejects.toThrow()
    expect(collect).not.toHaveBeenCalled()
  })
  it('deduplicates game lookups, batches at 100 and keeps missing games', async () => {
    const cache = new Map<string, string>()
    const get = vi.fn(async (_: string, ids: URLSearchParams) =>
      ids
        .getAll('id')
        .filter((id) => id !== '100')
        .map((id) => ({ id, name: 'Name ' + id })),
    )
    const ids = Array.from({ length: 137 }, (_, i) => String(i))
    const session = { get } as unknown as TwitchSession
    expect(await resolveGames(session, [...ids, '1', ''], cache, signal())).toBe(false)
    expect(get.mock.calls.map(([, p]) => p.size)).toEqual([100, 37])
    expect(cache.get('100')).toBe('Unknown game')
    await resolveGames(session, ids, cache, signal())
    expect(get).toHaveBeenCalledTimes(2)
  })
})
