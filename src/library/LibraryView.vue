<script setup lang="ts">
import { t, number, quantity, clipsCount, localizeError } from '../i18n'
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Layers,
  LoaderCircle,
  RotateCcw,
  SlidersHorizontal,
  TriangleAlert,
  X,
} from '@lucide/vue'
import { useApp } from '../app/context'
import IllustratedState from '../ui/IllustratedState.vue'
import { clipDate, clipTitle, creatorName, gameName, type LibraryClip } from './clips'
import { columns } from './useClipLibrary'
import LibraryFilters from './LibraryFilters.vue'
import LibraryPages from './LibraryPages.vue'
import LibrarySummary from './LibrarySummary.vue'
import LibraryTools from './LibraryTools.vue'
import ClipThumbnail from './ClipThumbnail.vue'
import ClipPreview from './ClipPreview.vue'
import './library-base.css'
import './library.css'

const { reset, inventory, library, prefs } = useApp()
const { loading, clips, count, issues, metadataFailed, error, retry, retryMetadata, refresh } =
  inventory
const {
  rows,
  sorted,
  range,
  page,
  order,
  filters,
  activeCount,
  onPage,
  shown,
  selectedCount,
  sort,
  toggle,
  bulk,
  clearFilters,
  clearSelection,
  hasSelection,
  setFilters,
} = library
const pending = computed(() => loading.value && !clips.value.length)
const clipCount = computed(() => clipsCount(clips.value.length))
const partial = computed(() => issues.value.length > 0)
const bulkLabel = computed(() => {
  const all = shown.value === sorted.value.length
  if (!partial.value)
    return quantity(all ? 'library.deselectAll' : 'library.selectAll', sorted.value.length)
  if (sorted.value.length === 1) return all ? t('library.deselectOne') : t('library.selectOne')
  return quantity(all ? 'library.deselectLoaded' : 'library.selectLoaded', sorted.value.length)
})
const empty = computed(() => !loading.value && !clips.value.length)
const open = ref(false)
const panel = ref<HTMLElement>()
const controls = ref<HTMLElement>()
const pageSelection = ref<HTMLInputElement>()
const preview = shallowRef<{ rows: readonly LibraryClip[]; start: string; trigger: HTMLElement }>()
function openPreview(clip: LibraryClip, event: Event) {
  preview.value = {
    rows: sorted.value,
    start: clip.id,
    trigger: event.currentTarget as HTMLElement,
  }
}
function focusSearch() {
  controls.value
    ?.querySelector<HTMLInputElement>('input[type=search]')
    ?.focus({ preventScroll: true })
}
async function closePreview() {
  const trigger = preview.value?.trigger
  preview.value = undefined
  await nextTick()
  if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  else focusSearch()
}
async function changeSelection(action: () => void, event: Event) {
  const control = event.currentTarget as HTMLElement
  action()
  await nextTick()
  if (!control.isConnected) focusSearch()
}
function closePanel() {
  open.value = false
  document.getElementById('filter-trigger')?.focus({ preventScroll: true })
}
function scrollToList() {
  const el = controls.value
  if (!el?.parentElement) return
  const offset = el.parentElement.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)
  if (offset < 0) window.scrollBy(0, offset)
}
watch([page, filters, order, () => prefs.value.pageSize], scrollToList, { flush: 'post' })
async function afterPagination(source: HTMLElement) {
  // Wait for the list scroll and for boundary buttons to become disabled.
  await nextTick()
  if (controls.value?.contains(source) && !source.matches(':disabled')) return
  const target = pageSelection.value
  if (!target) return
  target.focus({ preventScroll: true })
  if (target.getBoundingClientRect().bottom > innerHeight - 4)
    target.scrollIntoView({ block: 'nearest' })
}
watch(
  open,
  (enabled) => {
    if (enabled) panel.value?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <IllustratedState
    v-if="empty"
    library
    :kind="error || partial ? 'Error' : 'Empty'"
    :title="error || partial ? t('library.loadError') : t('library.empty')"
    :body="localizeError(error || issues[0]?.message) || t('library.emptyBody')"
    :detail="error || partial ? undefined : t('library.emptyDetail')"
  >
    <button class="primary" @click="error || partial ? retry() : refresh()">
      <RotateCcw />{{ error || partial ? t('library.retry') : t('library.refresh') }}
    </button>
    <button class="plain" @click="reset">{{ t('library.switchAccount') }}</button>
  </IllustratedState>
  <main
    v-else
    class="container library-page"
    :class="{ 'filters-open': open, 'library-pending': pending }"
  >
    <div class="library-title">
      <h1>
        {{ t('common.library') }}
        <span v-if="pending" class="ghost" aria-hidden="true"></span>
        <span
          v-else
          :aria-label="partial ? t('library.partial', { count: clipCount }) : clipCount"
          >{{ number(clips.length) }}</span
        >
      </h1>
      <button
        class="plain"
        :disabled="pending || (!selectedCount && !filters.only)"
        :class="{ highlight: filters.only }"
        :aria-pressed="filters.only"
        @click="setFilters({ only: !filters.only })"
      >
        <Layers />{{ filters.only ? t('library.all') : t('library.selectedOnly') }}
        <b v-if="pending" class="ghost" aria-hidden="true"></b
        ><b v-else>{{ number(selectedCount) }}</b>
      </button>
    </div>

    <div class="library-workspace">
      <div class="filter-track" :inert="!open || pending">
        <aside
          id="filter-panel"
          ref="panel"
          class="filter-sidebar"
          :aria-label="t('library.filter')"
          tabindex="-1"
          @keydown.esc.stop="closePanel"
        >
          <div>
            <strong><SlidersHorizontal />{{ t('library.filters') }}</strong>
            <button class="plain" :disabled="!activeCount" @click="clearFilters(true)">
              {{ t('library.clear') }}
            </button>
            <button class="plain" :aria-label="t('library.closeFilters')" @click="closePanel">
              <X />
            </button>
          </div>
          <LibraryFilters v-if="open" />
        </aside>
      </div>

      <div class="flexible">
        <div ref="controls" class="library-controls">
          <div :inert="pending">
            <LibraryTools v-model:open="open" />
            <LibraryPages
              v-if="sorted.length && !pending"
              :label="t('library.pages')"
              @navigate="afterPagination"
            />
            <div v-else class="pages-placeholder"></div>
            <span class="sr-only" role="status" aria-atomic="true">{{ range }}</span>
          </div>
        </div>

        <div class="sheet">
          <div v-if="loading" class="bulk loading-clips">
            <span role="status">
              <LoaderCircle class="spin" />
              <span>
                {{ clips.length ? t('library.checking') : t('library.finding') }}
                <template v-if="count">{{ t('library.found', { n: number(count) }) }}</template>
              </span>
            </span>
            <button class="plain" @click="reset">{{ t('library.cancelSignOut') }}</button>
          </div>
          <div v-else-if="partial || error" class="bulk incomplete-clips">
            <span role="alert"
              ><TriangleAlert />
              <span
                >{{ t('library.scan', { count: clipCount }) }}
                {{ localizeError(error || issues[0]?.message) }}</span
              >
            </span>
            <button class="plain" :aria-label="t('library.retryRemaining')" @click="retry">
              <RotateCcw />{{ t('library.retryRemaining') }}
            </button>
          </div>
          <div v-if="metadataFailed && !loading" class="bulk incomplete-clips">
            <span role="status"><TriangleAlert />{{ t('library.gamesError') }}</span>
            <button class="plain" @click="retryMetadata">
              <RotateCcw />{{ t('library.retryGames') }}
            </button>
          </div>
          <div v-if="rows.length && !pending" class="bulk library-bulk">
            <label>
              <input
                ref="pageSelection"
                type="checkbox"
                :checked="onPage === rows.length"
                :indeterminate="onPage > 0 && onPage < rows.length"
                @change="changeSelection(() => bulk(false), $event)"
              />
              {{ t('library.page', { n: rows.length }) }}
            </label>
            <button class="plain" @click="changeSelection(() => bulk(true), $event)">
              {{ bulkLabel }}
            </button>
            <button
              v-if="selectedCount"
              class="plain"
              @click="changeSelection(clearSelection, $event)"
            >
              {{ t('library.clearAll', { n: number(selectedCount) }) }}
            </button>
          </div>

          <IllustratedState
            v-if="!rows.length && !pending"
            kind="Empty"
            embedded
            :title="t('library.noMatch')"
            :body="t('library.noMatchBody')"
            :detail="t('library.noMatchDetail')"
          >
            <button class="primary" @click="clearFilters()">{{ t('library.clearFilters') }}</button>
          </IllustratedState>

          <div
            v-else
            class="clip-grid"
            role="table"
            :aria-label="t('library.clips')"
            :aria-busy="pending"
          >
            <div class="gridrow labels" role="row">
              <span role="columnheader" :aria-label="t('library.selection')"></span>
              <span
                v-for="(label, key) in columns"
                :key="key"
                role="columnheader"
                :aria-sort="
                  order.id === key ? (order.desc ? 'descending' : 'ascending') : undefined
                "
              >
                <button
                  class="plain column-sort"
                  :class="{ highlight: order.id === key }"
                  :disabled="pending"
                  :aria-label="t('library.sortBy', { label: t(label) })"
                  @click="sort(key)"
                >
                  {{ t(label)
                  }}<component
                    :is="order.id !== key ? ArrowUpDown : order.desc ? ArrowDown : ArrowUp"
                  />
                </button>
              </span>
            </div>

            <div
              v-for="clip in rows"
              :key="clip.id"
              role="row"
              class="gridrow item"
              :class="{ selected: hasSelection(clip.id) }"
            >
              <span role="cell">
                <input
                  type="checkbox"
                  :aria-label="t('library.select', { title: clipTitle(clip) })"
                  :checked="hasSelection(clip.id)"
                  @change="changeSelection(() => toggle(clip.id), $event)"
                />
              </span>
              <span role="cell">
                <button
                  class="clip plain"
                  aria-haspopup="dialog"
                  :title="clipTitle(clip)"
                  @click="openPreview(clip, $event)"
                >
                  <ClipThumbnail :clip="clip" />
                  <span class="caption"
                    ><strong>{{ clipTitle(clip) }}</strong
                    ><span>{{ t('library.by', { name: creatorName(clip) }) }}</span></span
                  >
                </button>
              </span>
              <span role="cell" :title="gameName(clip)">{{ gameName(clip) }}</span>
              <span role="cell">{{ number(clip.view_count || 0) }}</span>
              <span role="cell">{{ clipDate(clip) }}</span>
            </div>

            <template v-if="pending">
              <div v-for="i in 14" :key="i" class="gridrow item placeholder-row" aria-hidden="true">
                <i class="ghost ghost-check" />
                <div class="clip">
                  <i class="clip-scene ghost" />
                  <div class="caption">
                    <i class="ghost" :style="{ width: [48, 64, 39, 72, 56][i % 5] + '%' }" />
                    <i class="ghost" :style="{ width: [24, 31, 20][i % 3] + '%' }" />
                  </div>
                </div>
                <i class="ghost" style="width: 58%" /><i class="ghost" style="width: 48%" /><i
                  class="ghost"
                  style="width: 74%"
                />
              </div>
            </template>
          </div>
        </div>
        <LibraryPages
          v-if="sorted.length && !pending"
          :label="t('library.pagesBelow')"
          @navigate="afterPagination"
        />
      </div>

      <LibrarySummary />
    </div>
    <ClipPreview v-if="preview" :rows="preview.rows" :start="preview.start" @close="closePreview" />
  </main>
</template>
