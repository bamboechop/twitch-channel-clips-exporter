import { computed } from 'vue'
import { region, t } from '../i18n'
import { creatorName, gameName, type LibraryClip } from './clips'

export const facets = {
  game: 'common.game',
  creator: 'common.creator',
  language: 'common.language',
}
export type Facet = keyof typeof facets
export const facetKeys = Object.keys(facets) as Facet[]
export const durations = ['library.anyLength', 'library.short', 'library.medium', 'library.long']
export function filterDefaults() {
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
export type Filters = ReturnType<typeof filterDefaults>
export type FacetOption = { id: string; label: string; count: number }
export const unknownGameId = ''
export const gameFacetId = (clip: LibraryClip) =>
  clip.game === null ? unknownGameId : clip.game_id
const languages = computed(() => new Intl.DisplayNames(region.value, { type: 'language' }))
function languageName(code: string) {
  if (!code) return t('common.noLanguage')
  try {
    return languages.value.of(code) ?? code
  } catch {
    return code
  }
}

export function visibleOptions(
  options: readonly FacetOption[],
  selected: readonly string[],
  expanded: boolean,
) {
  const visible = options.filter((item, index) => index < 5 || selected.includes(item.id))
  return { items: expanded ? options : visible, hidden: options.length - visible.length }
}

export function indexClips(clips: readonly LibraryClip[]) {
  return clips.map((clip) => ({
    clip,
    timestamp: Date.parse(clip.created_at),
    words: [clip.title, clip.creator_name, gameName(clip)].join(' ').toLocaleLowerCase(),
    facets: {
      game: { id: gameFacetId(clip), label: gameName(clip) },
      creator: { id: clip.creator_id || clip.creator_name || '', label: creatorName(clip) },
      language: { id: clip.language || '', label: languageName(clip.language) },
    },
  }))
}

function midnight(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return new Date(NaN)
  const [, y, m, d] = match.map(Number)
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
    ? date
    : new Date(NaN)
}

export function dateBounds(filters: Pick<Filters, 'date' | 'from' | 'to'>) {
  let from = -Infinity
  let to = Infinity
  if (filters.date === 'custom') {
    if (filters.from) from = +midnight(filters.from)
    if (filters.to) {
      const end = midnight(filters.to)
      to = end.setDate(end.getDate() + 1)
    }
  } else if (filters.date) {
    const [year, month] = filters.date.split('-').map(Number)
    from = +new Date(year, month ? month - 1 : 0, 1)
    to = month ? +new Date(year, month, 1) : +new Date(year + 1, 0, 1)
  }
  return { from, to, invalid: Number.isNaN(from) || Number.isNaN(to) || from >= to }
}

export function filterClips(
  indexed: ReturnType<typeof indexClips>,
  filters: Filters,
  selected: ReadonlySet<string>,
) {
  const { from, to, invalid } = dateBounds(filters)
  const query = filters.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  const active = facetKeys.map((key) => new Set(filters[key]))
  const counts = {
    game: new Map<string, FacetOption>(),
    creator: new Map<string, FacetOption>(),
    language: new Map<string, FacetOption>(),
  }
  const matches: LibraryClip[] = []
  for (const { clip, timestamp, words, facets } of indexed) {
    const duration = clip.duration < 15 ? 1 : clip.duration <= 30 ? 2 : 3
    const base =
      !invalid &&
      timestamp >= from &&
      timestamp < to &&
      (!filters.only || selected.has(clip.id)) &&
      query.every((term) => words.includes(term)) &&
      (!filters.featured || clip.is_featured) &&
      (!filters.duration || duration === filters.duration) &&
      (clip.view_count || 0) >= Number(filters.minimum)
    const excluded = facetKeys.filter((key, i) => active[i].size && !active[i].has(facets[key].id))
    for (const key of facetKeys) {
      const item = facets[key]
      const entry = counts[key].get(item.id) ?? { ...item, count: 0 }
      if (base && (!excluded.length || (excluded.length === 1 && excluded[0] === key)))
        entry.count++
      counts[key].set(item.id, entry)
    }
    if (base && !excluded.length) {
      matches.push(clip)
    }
  }
  return {
    matches,
    invalid,
    counts: Object.fromEntries(
      facetKeys.map((key) => [
        key,
        [...counts[key].values()].sort(
          (a, b) => b.count - a.count || a.label.localeCompare(b.label, region.value),
        ),
      ]),
    ) as Record<Facet, FacetOption[]>,
  }
}
