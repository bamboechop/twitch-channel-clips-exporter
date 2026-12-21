import { computed, readonly, ref, shallowRef, triggerRef, watch, type Ref } from 'vue'
import {
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useVueTable,
  type ColumnDef,
} from '@tanstack/vue-table'
import { sortOrder, type Preferences, type SortKey } from '../app/preferences'
import { creatorName, clipTitle, type LibraryClip } from './clips'
import {
  facetKeys,
  filterClips,
  filterDefaults,
  indexClips,
  type Filters,
  type Facet,
} from './filters'

export const columns = { title: 'Clip', game: 'Game', views: 'Views', date: 'Created' }
const accessors = {
  id: (clip: LibraryClip) => clip.id,
  date: (clip: LibraryClip) => Date.parse(clip.created_at),
  views: (clip: LibraryClip) => clip.view_count || 0,
  seconds: (clip: LibraryClip) => clip.duration,
  title: clipTitle,
  creator: creatorName,
  game: (clip: LibraryClip) => clip.game,
}
const definitions: ColumnDef<LibraryClip>[] = Object.entries(accessors).map(([id, accessorFn]) => ({
  id,
  accessorFn,
  sortingFn: (left, right) => {
    const a = accessorFn(left.original)
    const b = accessorFn(right.original)
    if (typeof a === 'number' && typeof b === 'number') return a - b
    if (id === 'id') return a < b ? -1 : a > b ? 1 : 0
    return String(a).localeCompare(String(b))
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
  const order = computed(() => sortOrder(prefs.value.sort))
  const sorting = computed(() => [order.value, { id: 'id', desc: false }])
  const pagination = computed(() => ({ pageIndex: page.value - 1, pageSize: prefs.value.pageSize }))
  const indexed = computed(() => indexClips(clips.value))
  const emptySelection = new Set<string>()
  const filtered = computed(() =>
    filterClips(indexed.value, filters.value, filters.value.only ? selected.value : emptySelection),
  )
  const data = computed(() => filtered.value.matches)
  const pages = computed(() => Math.max(1, Math.ceil(data.value.length / prefs.value.pageSize)))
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
    start: computed(() => (page.value - 1) * prefs.value.pageSize),
    shown: computed(() =>
      data.value.reduce((n, clip) => n + Number(selected.value.has(clip.id)), 0),
    ),
    onPage,
    hasSelection,
    toggle,
    bulk,
    clearSelection,
    selectedCount: computed(() => selected.value.size),
    selectedClip: computed(() =>
      selected.value.size === 1
        ? clips.value.find((clip) => selected.value.has(clip.id))
        : undefined,
    ),
    reset() {
      clearFilters()
      clearSelection()
    },
  }
}
export type Library = ReturnType<typeof useClipLibrary>
