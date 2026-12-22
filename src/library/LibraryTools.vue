<script setup lang="ts">
import { t, clipsCount } from '../i18n'
import { cycleFocus } from '../ui/dialogFocus'
import { Search, SlidersHorizontal, ChevronDown, ArrowDown, ArrowUp, X } from '@lucide/vue'
import { onUnmounted, ref } from 'vue'
import { sortLabels, type SortKey } from '../app/preferences'
import { useApp } from '../app/context'
import LibraryFilters from './LibraryFilters.vue'

const sortGroups: Record<SortKey, string> = {
  date: 'sort.date',
  views: 'common.views',
  seconds: 'library.duration',
  title: 'sort.title',
  creator: 'common.creator',
  game: 'common.game',
}
const { filters, order, activeCount, sorted, sort, setFilters, clearFilters } = useApp().library
const open = defineModel<boolean>('open', { required: true })
const drawer = ref<HTMLDialogElement>()
const search = ref<HTMLInputElement>()
const narrow = matchMedia('(width < 1181px)')
const compact = ref(narrow.matches)
function resize() {
  compact.value = narrow.matches
  drawer.value?.close()
  open.value = false
}
narrow.addEventListener('change', resize)
onUnmounted(() => narrow.removeEventListener('change', resize))
function toggleFilters() {
  if (compact.value) drawer.value?.showModal()
  else open.value = !open.value
}
function sortChoice(event: Event) {
  const [key, direction] = (event.target as HTMLSelectElement).value.split(':')
  sort(key as SortKey, direction === '1')
}
function clearSearch() {
  setFilters({ query: '' })
  search.value?.focus()
}
</script>
<template>
  <div class="browse-tools">
    <div class="toolbar">
      <button
        id="filter-trigger"
        class="drawer-trigger"
        :class="{ applied: activeCount }"
        :aria-controls="compact ? 'filter-drawer' : 'filter-panel'"
        :aria-expanded="compact ? undefined : open"
        :aria-haspopup="compact ? 'dialog' : undefined"
        @click="toggleFilters"
      >
        <SlidersHorizontal />{{ t('library.filters') }}
        <span v-if="activeCount">{{ activeCount }}</span>
      </button>
      <div class="find">
        <Search />
        <input
          ref="search"
          :value="filters.query"
          type="search"
          :placeholder="compact || open ? t('library.search') : t('library.searchAll')"
          :aria-label="t('library.search')"
          @input="setFilters({ query: ($event.target as HTMLInputElement).value })"
          @keydown.esc.stop="clearSearch"
        />
        <button
          v-if="filters.query"
          class="plain clear-search"
          :aria-label="t('library.clearSearch')"
          @click="clearSearch"
        >
          <X />
        </button>
      </div>
      <label class="select order-choice">
        <component :is="order.desc ? ArrowDown : ArrowUp" />
        <select
          :aria-label="t('library.sort')"
          :value="order.id + ':' + Number(order.desc)"
          @change="sortChoice"
        >
          <optgroup v-for="(labels, key) in sortLabels" :key="key" :label="t(sortGroups[key])">
            <option v-for="(label, i) in labels" :key="i" :value="key + ':' + i">
              {{ t(label) }}
            </option>
          </optgroup>
        </select>
        <ChevronDown />
      </label>
    </div>
    <dialog
      @keydown.tab="cycleFocus"
      v-if="compact"
      id="filter-drawer"
      ref="drawer"
      class="filter-drawer"
      :aria-label="t('library.filter')"
      @click.self="drawer?.close()"
    >
      <div>
        <header>
          <h2>{{ t('library.filter') }}</h2>
          <button class="plain" :aria-label="t('library.closeFilters')" @click="drawer?.close()">
            <X />
          </button>
        </header>
        <LibraryFilters v-if="drawer" />
        <footer>
          <button class="plain" @click="clearFilters(true)">{{ t('library.clearFilters') }}</button>
          <button class="primary" @click="drawer?.close()">
            {{ t('library.show', { clips: clipsCount(sorted.length) }) }}
          </button>
        </footer>
      </div>
    </dialog>
  </div>
</template>
