<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import { Search, SlidersHorizontal, ChevronDown, ArrowDown, ArrowUp, X } from '@lucide/vue'
import LibraryFilters from './LibraryFilters.vue'
import { sortLabels, type Library, type SortKey } from './library'
const { lib } = defineProps<{ lib: Library }>()
const drawer = ref<HTMLDialogElement>()
const narrow = matchMedia('(width < 1181px)')
const compact = ref(narrow.matches)
function resize() {
  compact.value = narrow.matches
  drawer.value?.close()
  lib.open = false
}
narrow.addEventListener('change', resize)
onUnmounted(() => narrow.removeEventListener('change', resize))
function toggleFilters() {
  if (compact.value) drawer.value?.showModal()
  else lib.open = !lib.open
}
function sortChoice(event: Event) {
  const [key, direction] = (event.target as HTMLSelectElement).value.split(':')
  lib.sort = key as SortKey
  lib.desc = direction === '1'
}
</script>
<template>
  <div class="browse-tools">
    <div class="toolbar">
      <button
        id="filter-trigger"
        class="drawer-trigger"
        :class="{ applied: lib.activeCount }"
        :aria-controls="compact ? 'filter-drawer' : 'filter-panel'"
        :aria-expanded="compact ? undefined : lib.open"
        :aria-haspopup="compact ? 'dialog' : undefined"
        @click="toggleFilters"
      >
        <SlidersHorizontal />Filters
        <span v-if="lib.activeCount">{{ lib.activeCount }}</span>
      </button>
      <label class="find"
        ><Search /><input
          v-model="lib.filters.query"
          type="search"
          :placeholder="compact || lib.open ? 'Search clips' : 'Search clips, games or creators'"
          title="Search clips, games or creators"
          aria-label="Search clips"
      /></label>

      <label class="select order-choice">
        <component :is="lib.desc ? ArrowDown : ArrowUp" />
        <select aria-label="Sort" :value="lib.sort + ':' + Number(lib.desc)" @change="sortChoice">
          <optgroup
            v-for="(labels, key) in sortLabels"
            :key="key"
            :label="key === 'seconds' ? 'Duration' : key[0].toUpperCase() + key.slice(1)"
          >
            <option v-for="(label, i) in labels" :key="i" :value="key + ':' + i">
              {{ label }}
            </option>
          </optgroup></select
        ><ChevronDown />
      </label>
    </div>

    <dialog
      id="filter-drawer"
      ref="drawer"
      class="filter-drawer"
      aria-label="Filter clips"
      @click.self="drawer?.close()"
    >
      <div>
        <header>
          <h2>Filter clips</h2>
          <button class="plain" aria-label="Close filters" @click="drawer?.close()"><X /></button>
        </header>
        <LibraryFilters :lib="lib" />
        <footer>
          <button class="plain" @click="lib.clearAdvanced()">Clear filters</button
          ><button class="primary" @click="drawer?.close()">
            Show {{ lib.filtered.length }} {{ lib.filtered.length === 1 ? 'clip' : 'clips' }}
          </button>
        </footer>
      </div>
    </dialog>
  </div>
</template>
