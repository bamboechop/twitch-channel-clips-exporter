import { computed, reactive, ref, watch, type Ref } from 'vue'
import type { Clip } from './fixtures'

export const layouts = ['Toolbar', 'Sidebar', 'Timeline']
export const columns = { title: 'Clip', game: 'Game', views: 'Views', date: 'Created' }
export const sortLabels = {
  date: ['Oldest', 'Newest'],
  views: ['Fewest views', 'Most views'],
  seconds: ['Shortest', 'Longest'],
  title: ['Title A–Z', 'Title Z–A'],
  creator: ['Creator A–Z', 'Creator Z–A'],
  game: ['Game A–Z', 'Game Z–A'],
}
export type SortKey = keyof typeof sortLabels
export const facets = { game: 'Game', creator: 'Creator', language: 'Language' }
export type Facet = keyof typeof facets
export const durations = ['Any length', 'Under 15s', '15–30s', 'Over 30s']
function defaults() {
  return {
    query: '',
    only: false,
    date: '',
    from: '',
    to: '',
    game: [] as string[],
    creator: [] as string[],
    language: [] as string[],
    minimum: '',
    duration: 0,
    featured: false,
  }
}
export function useLibrary(inventory: Ref<Clip[]>, selected: Ref<Set<number>>) {
  const params = new URLSearchParams(location.search)
  const layout = ref(Math.max(0, ['A', 'B', 'C'].indexOf(params.get('variant') ?? '')))
  const filters = reactive(defaults())
  const sort = ref<SortKey>('date')
  const desc = ref(true)
  const page = ref(1)
  const size = ref(25)
  const years = computed(() =>
    [...new Set(inventory.value.map((c) => c.date.slice(0, 4)))].sort().reverse(),
  )
  const badDates = computed(
    () => filters.date === 'custom' && !!filters.from && !!filters.to && filters.from > filters.to,
  )
  function matches(c: Clip, except?: Facet | 'date') {
    const f = filters
    return (
      (!f.only || selected.value.has(c.id)) &&
      (except === 'date' ||
        (f.date === 'custom'
          ? (!f.from || c.date >= f.from) && (!f.to || c.date <= f.to)
          : c.date.startsWith(f.date))) &&
      (except === 'game' || !f.game.length || f.game.includes(c.game)) &&
      (except === 'creator' || !f.creator.length || f.creator.includes(c.creator)) &&
      (except === 'language' || !f.language.length || f.language.includes(c.language)) &&
      (!f.featured || c.featured) &&
      c.views >= Number(f.minimum) &&
      [true, c.seconds < 15, c.seconds >= 15 && c.seconds <= 30, c.seconds > 30][f.duration] &&
      [c.title, c.creator, c.game].join(' ').toLowerCase().includes(f.query.trim().toLowerCase())
    )
  }
  const counts = computed(() => {
    const options = {} as Record<Facet, { label: string; count: number }[]>
    for (const key of Object.keys(facets) as Facet[]) {
      const items = inventory.value.filter((c) => matches(c, key))
      options[key] = [...new Set(inventory.value.map((c) => c[key]))]
        .sort()
        .map((label) => ({ label, count: items.filter((c) => c[key] === label).length }))
    }
    return options
  })
  const timeline = computed(() => {
    const base = inventory.value.filter((c) => matches(c, 'date'))
    return years.value.map((year) => ({
      year,
      count: base.filter((c) => c.date.startsWith(year)).length,
    }))
  })
  const active = computed(() => {
    const items: { label: string; remove: () => void }[] = []
    const f = filters
    if (f.date)
      items.push({
        label: f.date === 'custom' ? (f.from || 'Start') + ' – ' + (f.to || 'Today') : f.date,
        remove: () => (f.date = ''),
      })
    for (const key of Object.keys(facets) as Facet[]) {
      for (const label of f[key])
        items.push({ label, remove: () => (f[key] = f[key].filter((v) => v !== label)) })
    }
    if (Number(f.minimum) > 0)
      items.push({ label: f.minimum + '+ views', remove: () => (f.minimum = '') })
    if (f.duration) items.push({ label: durations[f.duration], remove: () => (f.duration = 0) })
    if (f.featured) items.push({ label: 'Featured', remove: () => (f.featured = false) })
    return items
  })
  const filtered = computed(() =>
    inventory.value
      .filter((c) => matches(c))
      .sort((a, b) => {
        const x = a[sort.value],
          y = b[sort.value]
        const compare =
          typeof x === 'number' && typeof y === 'number'
            ? x - y
            : String(x).localeCompare(String(y))
        return (desc.value ? -compare : compare) || b.date.localeCompare(a.date) || a.id - b.id
      }),
  )
  const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / size.value)))
  const start = computed(() => (layout.value === 2 ? 0 : (page.value - 1) * size.value))
  const rows = computed(() => filtered.value.slice(start.value, page.value * size.value))
  const shown = computed(() => filtered.value.filter((c) => selected.value.has(c.id)).length)
  const onPage = computed(() => rows.value.filter((c) => selected.value.has(c.id)).length)
  function bulk(allMatches: boolean) {
    const targets = allMatches ? filtered.value : rows.value
    const remove = targets.every((c) => selected.value.has(c.id))
    for (const c of targets) remove ? selected.value.delete(c.id) : selected.value.add(c.id)
  }
  function clear() {
    Object.assign(filters, defaults())
  }
  function order(key: SortKey) {
    desc.value = sort.value === key ? !desc.value : ['date', 'views', 'seconds'].includes(key)
    sort.value = key
  }
  function go(p: number) {
    page.value = Math.max(1, Math.min(p, pages.value))
    if (layout.value !== 2) top()
  }
  function top() {
    const el = document.querySelector('.library-controls')
    if (!el?.parentElement) return
    const offset =
      el.parentElement.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)
    if (offset < 0) window.scrollBy(0, offset)
  }
  watch([filters, sort, desc, size], () => {
    page.value = 1
    top()
  })
  watch(pages, (n) => {
    if (page.value > n) page.value = n
  })
  watch(layout, (i) => {
    const url = new URL(location.href)
    url.searchParams.set('variant', 'ABC'[i])
    history.replaceState(null, '', url)
    window.scrollTo(0, 0)
  })
  return reactive({
    filters,
    layout,
    sort,
    desc,
    page,
    size,
    pages,
    start,
    filtered,
    rows,
    shown,
    onPage,
    active,
    years,
    counts,
    timeline,
    badDates,
    go,
    order,
    bulk,
    clear,
  })
}
export type Library = ReturnType<typeof useLibrary>
