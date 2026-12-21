import { effectScope, ref } from 'vue'
import { expect, it } from 'vitest'
import type { Preferences, SortKey } from '../app/preferences'
import { clip } from '../../tests/support/clips'
import { useClipLibrary } from './useClipLibrary'
import { unknownGameId } from './filters'

function library(rows = Array.from({ length: 137 }, (_, i) => clip(i))) {
  const data = ref(rows)
  const prefs = ref<Preferences>({ pageSize: 25, sort: 'newest', format: 'both' })
  const scope = effectScope()
  const state = scope.run(() =>
    useClipLibrary(data, prefs, (patch) => {
      prefs.value = { ...prefs.value, ...patch }
    }),
  )!
  return { state, scope, data, prefs }
}
it('sorts every column in both directions and keeps equal values ordered by ID', () => {
  const a = clip(1)
  const b = { ...a, id: 'alternate' }
  const c = clip(2)
  const { state, scope } = library([c, a, b])
  for (const id of ['date', 'views', 'seconds', 'title', 'creator', 'game'] as SortKey[]) {
    state.sort(id, false)
    expect(state.sorted.value.map((clip) => clip.id)).toEqual([b.id, a.id, c.id])
    state.sort(id, true)
    expect(state.sorted.value.map((clip) => clip.id)).toEqual([c.id, b.id, a.id])
  }
  scope.stop()
})
it('keeps selection independent of the page and filters', () => {
  const { state, scope, data } = library()
  state.bulk(false)
  expect(state.selectedCount.value).toBe(25)
  state.go(2)
  expect(state.onPage.value).toBe(0)
  state.bulk(true)
  expect(state.selectedCount.value).toBe(137)
  state.bulk(false)
  expect(state.selectedCount.value).toBe(112)
  state.setFilters({ query: 'Highlight 136' })
  expect(state.page.value).toBe(1)
  expect(state.shown.value).toBe(1)
  expect(state.selectedCount.value).toBe(112)
  state.bulk(true)
  expect(state.selectedCount.value).toBe(111)
  state.clearFilters()
  state.setFilters({ only: true })
  expect(state.sorted.value).toHaveLength(111)
  state.size(100)
  state.go(2)
  expect(state.rows.value).toHaveLength(11)
  data.value = data.value.slice(0, 50)
  expect(state.page.value).toBe(1)
  state.setFilters({ query: 'Highlight 0', minimum: '100' })
  state.sort('views', false)
  state.clearSelection()
  expect(state.rows.value).toEqual(data.value.slice(10))
  expect(state.selectedCount.value).toBe(0)
  expect(state.filters.value).toMatchObject({ only: false, query: 'Highlight 0', minimum: '100' })
  expect(state.order.value).toEqual({ id: 'views', desc: false })
  scope.stop()
})

it('keeps sorting and page stable when only the export format changes', () => {
  const { state, scope, prefs } = library()
  state.sort('title', false)
  state.go(2)
  const order = state.order.value
  const rows = state.rows.value
  prefs.value = { ...prefs.value, format: 'portrait' }
  expect(state.order.value).toBe(order)
  expect(state.rows.value).toBe(rows)
  expect(state.page.value).toBe(2)
  scope.stop()
})

it('moves the active Unknown game choice to recovered game IDs while keeping other choices', () => {
  const [a, b, c, d] = [clip(0, { game: null }), clip(1, { game: null }), clip(2), clip(3)]
  const { state, scope, data } = library([a, b, c, d])
  state.setFilters({ query: 'Highlight', game: [unknownGameId, c.game_id] })
  state.toggle(a.id)
  expect(state.counts.value.game.find((entry) => entry.id === unknownGameId)?.count).toBe(2)

  const recoveredA = { ...a, game: 'Recovered A' }
  data.value = [recoveredA, b, c, d]
  expect(state.filters.value.game).toEqual([c.game_id, a.game_id, unknownGameId])
  expect(state.sorted.value.map((clip) => clip.id)).toEqual([c.id, b.id, a.id])
  expect(state.selectedClips.value).toEqual([recoveredA])

  data.value = [recoveredA, { ...b, game: 'Recovered B' }, c, d]
  expect(state.filters.value.game).toEqual([c.game_id, a.game_id, b.game_id])
  expect(state.sorted.value.map((clip) => clip.id)).toEqual([c.id, b.id, a.id])
  expect(state.filters.value.query).toBe('Highlight')
  expect(state.hasSelection(a.id)).toBe(true)
  scope.stop()
})
