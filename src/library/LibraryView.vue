<script setup lang="ts">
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
const clipCount = computed(
  () => clips.value.length + (clips.value.length === 1 ? ' clip' : ' clips'),
)
const partial = computed(() => issues.value.length > 0)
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
    :title="error || partial ? 'Could not load clips' : 'No clips on this channel yet'"
    :body="
      error ||
      issues[0]?.message ||
      'Clips made on your channel by you or your viewers will appear here.'
    "
    :detail="
      error || partial
        ? undefined
        : 'Clips you made on other channels stay in those channels’ libraries.'
    "
  >
    <button class="primary" @click="error || partial ? retry() : refresh()">
      <RotateCcw />{{ error || partial ? 'Retry library' : 'Refresh library' }}
    </button>
    <button class="plain" @click="reset">Switch account</button>
  </IllustratedState>
  <main
    v-else
    class="container library-page"
    :class="{ 'filters-open': open, 'library-pending': pending }"
  >
    <div class="library-title">
      <h1>
        Clip library
        <span v-if="pending" class="ghost" aria-hidden="true"></span>
        <span v-else :aria-label="partial ? clipCount + ' loaded' : clipCount">{{
          clips.length
        }}</span>
      </h1>
      <button
        class="plain"
        :disabled="pending || (!selectedCount && !filters.only)"
        :class="{ highlight: filters.only }"
        :aria-pressed="filters.only"
        @click="setFilters({ only: !filters.only })"
      >
        <Layers />{{ filters.only ? 'Show all clips' : 'Selected only' }}
        <b v-if="pending" class="ghost" aria-hidden="true"></b><b v-else>{{ selectedCount }}</b>
      </button>
    </div>

    <div class="library-workspace">
      <div class="filter-track" :inert="!open || pending">
        <aside
          id="filter-panel"
          ref="panel"
          class="filter-sidebar"
          aria-label="Filter clips"
          tabindex="-1"
          @keydown.esc.stop="closePanel"
        >
          <div>
            <strong><SlidersHorizontal />Filters</strong>
            <button class="plain" :disabled="!activeCount" @click="clearFilters(true)">
              Clear
            </button>
            <button class="plain" aria-label="Close filters" @click="closePanel"><X /></button>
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
              label="Clip pages"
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
                {{ clips.length ? 'Checking remaining clips…' : 'Finding your clips…' }}
                <template v-if="count">{{ count }} found</template>
              </span>
            </span>
            <button class="plain" @click="reset">Cancel and sign out</button>
          </div>
          <div v-else-if="partial || error" class="bulk incomplete-clips">
            <span role="alert"
              ><TriangleAlert />
              <span
                >{{ clipCount }} loaded. Scan incomplete. {{ error || issues[0]?.message }}</span
              >
            </span>
            <button class="plain" aria-label="Retry remaining clips" @click="retry">
              <RotateCcw />Retry remaining clips
            </button>
          </div>
          <div v-if="metadataFailed && !loading" class="bulk incomplete-clips">
            <span role="status"><TriangleAlert />Some game names could not be loaded.</span>
            <button class="plain" @click="retryMetadata"><RotateCcw />Retry game names</button>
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
              This page ({{ rows.length }})
            </label>
            <button class="plain" @click="changeSelection(() => bulk(true), $event)">
              {{ shown === sorted.length ? 'Deselect' : 'Select' }}
              <template v-if="partial && sorted.length === 1">loaded clip</template>
              <template v-else
                >all {{ sorted.length }} {{ partial ? 'loaded matches' : 'matching' }}</template
              >
            </button>
            <button
              v-if="selectedCount"
              class="plain"
              @click="changeSelection(clearSelection, $event)"
            >
              Clear all ({{ selectedCount }})
            </button>
          </div>

          <IllustratedState
            v-if="!rows.length && !pending"
            kind="Empty"
            embedded
            title="No clips match your filters"
            body="Try a different search or widen the date range."
            detail="Clearing filters keeps your current selection."
          >
            <button class="primary" @click="clearFilters()">Clear filters</button>
          </IllustratedState>

          <div v-else class="clip-grid" role="table" aria-label="Clips" :aria-busy="pending">
            <div class="gridrow labels" role="row">
              <span role="columnheader" aria-label="Selection"></span>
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
                  :aria-label="'Sort by ' + label"
                  @click="sort(key)"
                >
                  {{ label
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
                  :aria-label="'Select clip: ' + clipTitle(clip)"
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
                    ><span>by {{ creatorName(clip) }}</span></span
                  >
                </button>
              </span>
              <span role="cell" :title="gameName(clip)">{{ gameName(clip) }}</span>
              <span role="cell">{{ (clip.view_count || 0).toLocaleString() }}</span>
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
          label="Clip pages below list"
          @navigate="afterPagination"
        />
      </div>

      <LibrarySummary />
    </div>
    <ClipPreview v-if="preview" :rows="preview.rows" :start="preview.start" @close="closePreview" />
  </main>
</template>
