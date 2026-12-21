<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ListFilter, Search, CheckCircle2 } from '@lucide/vue'
import type { Flow } from './exportDemo'
import ClipList from './ClipList.vue'
import FileCounts from './FileCounts.vue'
import Destination from './Destination.vue'
import ExportActions from './ExportActions.vue'
import Scene from './Scene.vue'
const { f } = defineProps<{ f: Flow }>()
const search = ref('')
const filter = ref('all')
const expanded = ref(false)
function clearFilters() {
  search.value = ''
  filter.value = 'all'
}
watch(
  () => f.page,
  (page) => {
    search.value = ''
    filter.value = page === 4 ? 'Missing' : 'all'
    expanded.value = page !== 5
  },
  { immediate: true },
)
const states = computed(
  () =>
    new Set(f.selection.flatMap((c) => [f.status(c, 0), f.status(c, 1)]).filter((s) => s !== '—')),
)
const rows = computed(() =>
  f.selection.filter(
    (c) =>
      c.title.toLowerCase().includes(search.value.toLowerCase()) &&
      (filter.value === 'all' || [f.status(c, 0), f.status(c, 1)].includes(filter.value)),
  ),
)
</script>

<template>
  <div class="queue-view">
    <button v-if="f.page !== 2" class="plain" @click="f.go(0)"><ArrowLeft />Clip library</button>
    <h1>{{ f.title }}</h1>
    <div class="queue-grid">
      <section class="queue-table">
        <div v-if="f.page === 5" class="queue-success">
          <CheckCircle2 /><strong>{{ f.summary }}</strong>
          <button class="plain" @click="expanded = !expanded">
            {{ expanded ? 'Hide details' : 'View details' }}
          </button>
        </div>
        <template v-if="expanded">
          <div class="queue-tools">
            <label class="find"
              ><Search /><input
                v-model="search"
                type="search"
                placeholder="Find a clip in this export"
                aria-label="Find a clip"
            /></label>
            <label class="select"
              ><ListFilter /><select aria-label="Filter by status" v-model="filter">
                <option value="all">All statuses</option>
                <option v-for="s in states" :key="s">{{ s }}</option>
                <option v-if="!states.has(filter) && filter !== 'all'">{{ filter }}</option>
              </select></label
            >
          </div>
          <ClipList :f="f" :rows="rows" />
          <div v-if="!rows.length" class="empty">
            No matching clips.
            <button @click="clearFilters">Clear filters</button>
          </div>
        </template>
      </section>
      <aside class="queue-aside">
        <h2>{{ f.page === 1 ? 'Your export' : f.page === 4 ? 'Recovery' : 'Export summary' }}</h2>
        <strong aria-live="polite">{{ f.summary }}</strong>
        <div v-if="f.page !== 1" class="meter">
          <div :style="{ width: f.progress + '%' }"></div>
        </div>
        <FileCounts :f="f" />
        <div v-if="f.page === 2" class="now clip">
          <Scene :clip="f.active.clip" />
          <span class="caption"
            ><strong>{{ f.active.clip.title }}</strong
            ><span>{{ f.active.format }}</span></span
          >
        </div>
        <Destination v-if="f.page === 1" :f="f" />
        <p v-else>{{ f.note }}</p>
        <ExportActions :f="f" />
      </aside>
    </div>
  </div>
</template>
