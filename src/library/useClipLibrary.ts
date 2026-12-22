import { number, region, t } from '../i18n'
import { computed, readonly, ref, shallowRef, triggerRef, watch, type Ref } from 'vue'
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
  type ColumnDef,
} from '@tanstack/vue-table'
import { sortOrder, type Preferences, type SortKey } from '../app/preferences'
import { creatorName, clipTitle, gameName, type LibraryClip } from './clips'
import {
  facetKeys,
  filterClips,
  filterDefaults,
  gameFacetId,
  indexClips,
  unknownGameId,
  type Filters,
  type Facet,
} from './filters'

export const columns = {
  title: 'common.clip',
  game: 'common.game',
  views: 'common.views',
  date: 'common.created',
}
const accessors = {
  id: (clip: LibraryClip) => clip.id,
  date: (clip: LibraryClip) => Date.parse(clip.created_at),
  views: (clip: LibraryClip) => clip.view_count || 0,
  seconds: (clip: LibraryClip) => clip.duration,
  title: clipTitle,
  creator: creatorName,
  game: gameName,
}
const definitions: ColumnDef<LibraryClip>[] = Object.entries(accessors).map(([id, accessorFn]) => ({
  id,
  accessorFn,
  sortingFn: (left, right) => {
    const a = accessorFn(left.original)
    const b = accessorFn(right.original)
    if (typeof a === 'number' && typeof b === 'number') return a - b
    if (id === 'id') return a < b ? -1 : a > b ? 1 : 0
    return String(a).localeCompare(String(b), region.value)
  },
}))

export function useClipLibrary(
  clips: Readonly<Ref<readonly LibraryClip[]>>,
  prefs: Readonly<Ref<Preferences>>,
  update: (patch: Partial<Preferences>) => void,
) {
  const filters = ref(filterDefaults())
  const selected = shallowRef(new Set<string>())
  const page = ref(1)
  const pageSize = computed(() => prefs.value.pageSize)
  const sortPreference = computed(() => prefs.value.sort)
  const order = computed(() => sortOrder(sortPreference.value))
  const sorting = computed(() => [order.value, { id: 'id', desc: false }])
  const pagination = computed(() => ({ pageIndex: page.value - 1, pageSize: pageSize.value }))
  const indexed = computed(() => indexClips(clips.value))
  const emptySelection = new Set<string>()
  const filtered = computed(() =>
    filterClips(indexed.value, filters.value, filters.value.only ? selected.value : emptySelection),
  )
  const data = computed(() => filtered.value.matches)
  const pages = computed(() => Math.max(1, Math.ceil(data.value.length / pageSize.value)))
  const table = useVueTable({
    get data() {
      return data.value
    },
    columns: definitions,
    getRowId: (clip) => clip.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
    state: {
      get pagination() {
        return pagination.value
      },
      get sorting() {
        return sorting.value
      },
    },
  })
  const rows = computed<readonly LibraryClip[]>(() =>
    table.getRowModel().rows.map((row) => row.original),
  )
  const sorted = computed<readonly LibraryClip[]>(() =>
    table.getSortedRowModel().rows.map((row) => row.original),
  )
  const range = computed(() => {
    const start = (page.value - 1) * pageSize.value
    return rows.value.length
      ? t('common.of', {
          current: number(start + 1) + '–' + number(start + rows.value.length),
          total: number(sorted.value.length),
        })
      : ''
  })
  const onPage = computed(() => rows.value.filter((clip) => selected.value.has(clip.id)).length)
  const years = computed(() =>
    [...new Set(indexed.value.map(({ timestamp }) => String(new Date(timestamp).getFullYear())))]
      .sort()
      .reverse(),
  )
  const activeCount = computed(() => {
    const f = filters.value
    return (
      facetKeys.reduce((n, key) => n + f[key].length, 0) +
      Number(!!f.date) +
      Number(+f.minimum > 0) +
      Number(!!f.duration) +
      Number(f.featured)
    )
  })
  function setFilters(patch: Partial<Filters>) {
    filters.value = { ...filters.value, ...patch }
    page.value = 1
  }
  function toggleFacet(key: Facet, id: string) {
    const choices = filters.value[key]
    setFilters({
      [key]: choices.includes(id) ? choices.filter((choice) => choice !== id) : [...choices, id],
    })
  }
  function clearFilters(advanced = false) {
    const { query, only } = filters.value
    setFilters({ ...filterDefaults(), ...(advanced ? { query, only } : {}) })
  }
  function select(ids: Iterable<string>, include: boolean) {
    const selection = selected.value
    for (const id of ids) {
      if (include) selection.add(id)
      else selection.delete(id)
    }
    triggerRef(selected)
  }
  function hasSelection(id: string) {
    return selected.value.has(id)
  }
  function toggle(id: string) {
    select([id], !hasSelection(id))
  }
  function bulk(allMatches: boolean) {
    const targets = allMatches ? data.value : rows.value
    const include = !targets.every(({ id }) => hasSelection(id))
    select(
      targets.map(({ id }) => id),
      include,
    )
  }
  function clearSelection() {
    if (filters.value.only) setFilters({ only: false })
    selected.value = new Set()
  }
  function sort(
    id: SortKey,
    desc = order.value.id === id ? !order.value.desc : ['date', 'views', 'seconds'].includes(id),
  ) {
    update({ sort: `${id}:${desc ? 1 : 0}` })
    page.value = 1
  }
  function size(pageSize: Preferences['pageSize']) {
    update({ pageSize })
    page.value = 1
  }
  function go(p: number) {
    if (Number.isInteger(p)) page.value = Math.max(1, Math.min(p, pages.value))
  }
  watch(
    clips,
    (current, previous) => {
      const active = filters.value.game
      if (!active.includes(unknownGameId)) return
      // Keep the categories selected through Unknown game checked as their names become available.
      const unresolved = new Set(
        previous.filter((clip) => clip.game === null).map((clip) => clip.game_id),
      )
      const choices = new Set(active.filter((id) => id !== unknownGameId))
      for (const clip of current) {
        if (unresolved.has(clip.game_id)) choices.add(gameFacetId(clip))
      }
      if (choices.size !== active.length || active.some((id) => !choices.has(id)))
        filters.value = { ...filters.value, game: [...choices] }
    },
    { flush: 'sync' },
  )
  watch(pages, () => go(page.value), { flush: 'sync' })
  return {
    filters: readonly(filters),
    setFilters,
    toggleFacet,
    clearFilters,
    activeCount,
    years,
    counts: computed(() => filtered.value.counts),
    badDates: computed(() => filtered.value.invalid),
    order,
    sort,
    size,
    go,
    page: readonly(page),
    pages,
    rows,
    sorted,
    range,
    shown: computed(() =>
      data.value.reduce((n, clip) => n + Number(selected.value.has(clip.id)), 0),
    ),
    onPage,
    hasSelection,
    toggle,
    bulk,
    clearSelection,
    selectedCount: computed(() => selected.value.size),
    selectedClips: computed(() => clips.value.filter((c) => selected.value.has(c.id))),
    reset() {
      clearFilters()
      clearSelection()
    },
  }
}
export type Library = ReturnType<typeof useClipLibrary>
