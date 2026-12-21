<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown, ListFilter, Search } from '@lucide/vue'
import type { Flow } from './exportDemo'
import ClipList from './ClipList.vue'
import StateIllustrated from './StateIllustrated.vue'
const { f, withHeading, pending } = defineProps<{
  f: Flow
  withHeading?: boolean
  pending?: boolean
}>()
const search = ref('')
const filter = ref('all')
function clearFilters() {
  search.value = ''
  filter.value = 'all'
}
watch(
  () => f.page,
  (page) => {
    clearFilters()
    if (page === 4) filter.value = 'Missing'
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
      c.title.toLowerCase().includes(search.value.trim().toLowerCase()) &&
      (filter.value === 'all' || [f.status(c, 0), f.status(c, 1)].includes(filter.value)),
  ),
)
</script>
<template>
  <div class="queue-table" :class="{ 'guide-details': withHeading }">
    <div class="queue-tools">
      <div v-if="withHeading" class="details-heading">
        <h2>Clip list</h2>
        <span aria-live="polite">{{ rows.length }} of {{ f.selection.length }}</span>
      </div>
      <label class="find"
        ><Search /><input
          v-model="search"
          type="search"
          placeholder="Find a clip in this export"
          aria-label="Find a clip"
      /></label>
      <label class="select" :inert="pending"
        ><ListFilter /><select aria-label="Filter by status" v-model="filter" :disabled="pending">
          <option value="all">All statuses</option>
          <option v-for="s in pending ? [] : states" :key="s">{{ s }}</option>
          <option v-if="!states.has(filter) && filter !== 'all'">{{ filter }}</option></select
        ><ChevronDown
      /></label>
    </div>
    <ClipList v-if="rows.length" :f="f" :rows="rows" :pending="pending" />
    <div v-else class="sheet">
      <StateIllustrated scenario="nomatch" @go="clearFilters" />
    </div>
  </div>
</template>
