import { expect, it, vi } from 'vitest'
import { clip } from '../../tests/support/clips'
import { dateBounds, filterClips, filterDefaults, indexClips, visibleOptions } from './filters'

it('matches search terms across fields and uses OR within facets and AND across them', () => {
  const fixtures = [
    clip(0, {
      title: 'Amazing finish',
      creator_name: 'Viewer',
      game: 'Orbit',
      game_id: 'a',
      language: 'en',
    }),
    clip(1, {
      title: 'Amazing round',
      creator_name: 'Viewer',
      game: 'Pinball',
      game_id: 'b',
      language: 'en',
    }),
    clip(2, {
      title: 'Amazing finish',
      creator_name: 'Viewer',
      game: 'Orbit',
      game_id: 'a',
      language: 'de',
    }),
    clip(3, {
      title: 'Amazing finish',
      creator_name: 'Viewer',
      game: 'Other',
      game_id: 'c',
      language: 'en',
    }),
    clip(4, {
      title: 'Boring',
      creator_name: 'Viewer',
      game: 'Orbit',
      game_id: 'a',
      language: 'en',
    }),
  ]
  const result = filterClips(
    indexClips(fixtures),
    {
      ...filterDefaults(),
      query: '  AMAZING viewer ',
      game: ['a', 'b'],
      language: ['en'],
    },
    new Set([clip(0).id, clip(2).id]),
  )
  expect(result.matches).toEqual(fixtures.slice(0, 2))
  expect(result.counts.game.map(({ id, count }) => [id, count])).toEqual([
    ['a', 1],
    ['c', 1],
    ['b', 1],
  ])
  expect(result.counts.language.map(({ id, count }) => [id, count])).toEqual([
    ['en', 2],
    ['de', 1],
  ])
})
it('includes selected lower-ranked facet options and expands all options', () => {
  const options = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    label: String(i),
    count: 10 - i,
  }))
  const initial = visibleOptions(options, ['8'], false)
  expect(initial.items.map(({ id }) => id)).toEqual(['0', '1', '2', '3', '4', '8'])
  expect(initial.hidden).toBe(4)
  expect(visibleOptions(options, ['8'], true).items).toHaveLength(10)
})
it('uses inclusive local dates, including a 23-hour spring DST day', () => {
  vi.stubEnv('TZ', 'America/New_York')
  try {
    const filters = { ...filterDefaults(), date: 'custom', from: '2025-03-09', to: '2025-03-09' }
    const { from, to, invalid } = dateBounds(filters)
    expect(invalid).toBe(false)
    expect(to - from).toBe(23 * 60 * 60 * 1000)
    const fixtures = [-1, 0, to - from - 1, to - from].map((offset, i) =>
      clip(i, { created_at: new Date(from + offset).toISOString() }),
    )
    expect(filterClips(indexClips(fixtures), filters, new Set()).matches).toEqual(
      fixtures.slice(1, 3),
    )
    expect(dateBounds({ ...filters, from: '2025-03-10' }).invalid).toBe(true)
    expect(dateBounds({ ...filters, from: '' }).from).toBe(-Infinity)
    expect(dateBounds({ ...filters, to: '' }).to).toBe(Infinity)
  } finally {
    vi.unstubAllEnvs()
  }
})
it.each([
  [1, 0],
  [2, 1],
  [3, 3],
])('applies duration group %i, minimum views and featured status', (duration, expected) => {
  const fixtures = [14.9, 15, 30, 30.1].map((duration, i) =>
    clip(i, { duration, view_count: i === 2 ? 99 : 100, is_featured: true }),
  )
  fixtures.push(clip(4, { duration: 30, view_count: 100, is_featured: false }))
  expect(
    filterClips(
      indexClips(fixtures),
      {
        ...filterDefaults(),
        minimum: '100',
        featured: true,
        duration,
      },
      new Set(),
    ).matches,
  ).toEqual([fixtures[expected]])
})
