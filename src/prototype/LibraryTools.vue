<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import {
  Search,
  SlidersHorizontal,
  CalendarDays,
  Gamepad2,
  UserRound,
  ChevronDown,
  ArrowDown,
  ArrowUp,
  X,
  Eye,
  Clock3,
} from '@lucide/vue'
import LibraryFilters from './LibraryFilters.vue'
import { sortLabels, type Library, type SortKey } from './library'
const { lib } = defineProps<{ lib: Library }>()
const f = lib.filters
const pop = ref('')
const drawer = ref<HTMLDialogElement>()
const drawerGroup = ref('all')
const tools = ref<HTMLElement>()
const menus = [
  { key: 'date', label: 'Date', icon: CalendarDays },
  { key: 'game', label: 'Game', icon: Gamepad2 },
  { key: 'creator', label: 'Creator', icon: UserRound },
  { key: 'more', label: 'More filters', icon: SlidersHorizontal },
]
const priorities = [
  { key: 'date', icon: CalendarDays, label: 'Date' },
  { key: 'views', icon: Eye, label: 'Views' },
  { key: 'seconds', icon: Clock3, label: 'Length' },
] as const
const peak = computed(() => Math.max(1, ...lib.timeline.map((t) => t.count)))
function openMenu(group: string) {
  if (group === 'all' || matchMedia('(max-width: 640px), (max-height: 600px)').matches) {
    pop.value = ''
    drawerGroup.value = group
    drawer.value?.showModal()
  } else pop.value = pop.value === group ? '' : group
}
function away(e: Event) {
  if (!(e.target as Element).closest('.filter-menus')) pop.value = ''
}
function closePop() {
  tools.value?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus()
  pop.value = ''
}
onMounted(() => {
  document.addEventListener('pointerdown', away)
  document.addEventListener('focusin', away)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', away)
  document.removeEventListener('focusin', away)
})
watch(
  () => lib.layout,
  () => (pop.value = ''),
)
function sortChoice(event: Event) {
  const [key, direction] = (event.target as HTMLSelectElement).value.split(':')
  lib.sort = key as SortKey
  lib.desc = direction === '1'
}
</script>
<template>
  <div ref="tools" class="browse-tools" @keydown.esc="closePop">
    <div v-if="lib.layout === 2" class="year-chart" aria-label="Filter by year">
      <button
        v-for="t in lib.timeline"
        :key="t.year"
        :aria-pressed="f.date.startsWith(t.year)"
        @click="f.date = f.date.startsWith(t.year) ? '' : t.year"
      >
        <span
          >{{ t.year }}<b>{{ t.count }}</b></span
        >
        <i><i :style="{ width: (100 * t.count) / peak + '%' }" /></i>
      </button>
    </div>
    <div class="toolbar">
      <label class="find"
        ><Search /><input
          v-model="f.query"
          type="search"
          placeholder="Search clips, games or creators"
          aria-label="Search clips"
      /></label>
      <button v-if="lib.layout !== 0" class="drawer-trigger" @click="openMenu('all')">
        <SlidersHorizontal />Filters{{ lib.active.length ? ' · ' + lib.active.length : '' }}
      </button>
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
    <div v-if="lib.layout === 0" class="filter-menus">
      <div v-for="menu in menus" :key="menu.key" class="filter-menu">
        <button :aria-expanded="pop === menu.key" @click="openMenu(menu.key)">
          <component :is="menu.icon" />{{ menu.label }}<ChevronDown />
        </button>
        <div v-if="pop === menu.key" class="filter-pop">
          <LibraryFilters :lib="lib" :group="menu.key" />
          <button class="primary" @click="closePop">
            Show {{ lib.filtered.length }} {{ lib.filtered.length === 1 ? 'clip' : 'clips' }}
          </button>
        </div>
      </div>
    </div>
    <div v-if="lib.layout === 2" class="sort-shortcuts">
      <span>Sort by</span>
      <button
        class="plain"
        v-for="item in priorities"
        :key="item.key"
        :aria-pressed="lib.sort === item.key"
        @click="lib.order(item.key)"
      >
        <component :is="item.icon" />{{ item.label
        }}<component v-if="lib.sort === item.key" :is="lib.desc ? ArrowDown : ArrowUp" />
      </button>
    </div>
    <div v-if="lib.active.length || f.query || f.only" class="active-filters">
      <button
        v-for="a in lib.active"
        :key="a.label"
        @click="a.remove()"
        :aria-label="'Remove ' + a.label"
      >
        {{ a.label }} <X />
      </button>
      <button class="plain" @click="lib.clear()">Clear filters</button>
    </div>
    <dialog
      ref="drawer"
      class="filter-drawer"
      :class="{ 'single-filter': drawerGroup !== 'all' }"
      aria-label="Filter clips"
      @click.self="drawer?.close()"
    >
      <div>
        <header>
          <h2>{{ menus.find((m) => m.key === drawerGroup)?.label ?? 'Filter clips' }}</h2>
          <button class="plain" aria-label="Close filters" @click="drawer?.close()"><X /></button>
        </header>
        <LibraryFilters :lib="lib" :group="drawerGroup" />
        <footer>
          <button class="plain" @click="lib.clear()">Clear filters</button
          ><button class="primary" @click="drawer?.close()">
            Show {{ lib.filtered.length }} {{ lib.filtered.length === 1 ? 'clip' : 'clips' }}
          </button>
        </footer>
      </div>
    </dialog>
  </div>
</template>
