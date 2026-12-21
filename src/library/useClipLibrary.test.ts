import { effectScope, ref } from 'vue'
import { expect, it } from 'vitest'
import type { Preferences, SortKey } from '../app/preferences'
import { clip } from '../../tests/support/clips'
import { useClipLibrary } from './useClipLibrary'

function library(rows = Array.from({ length: 137 }, (_, i) => clip(i))) {
  const data = ref(rows)
  const prefs = ref<Preferences>({ pageSize: 25, sort: 'newest', format: 'both' })
  const scope = effectScope()
  const state = scope.run(() =>
    useClipLibrary(data, prefs, (patch) => {
      prefs.value = { ...prefs.value, ...patch }
    }),
  )!
  return { state, scope, data }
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
  state.clearSelection()
  expect(state.rows.value).toEqual([])
  state.reset()
  expect(state.selectedCount.value).toBe(0)
  expect(state.filters.value.only).toBe(false)
  scope.stop()
})
