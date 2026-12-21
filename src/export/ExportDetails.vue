<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, ListFilter, Search, Check, Monitor, Smartphone } from '@lucide/vue'
import { useApp } from '../app/context'
import { clipTitle, clipDate } from '../library/clips'
import ClipThumbnail from '../library/ClipThumbnail.vue'
import IllustratedState from '../ui/IllustratedState.vue'
const {
  ask,
  review: { view, busy },
} = useApp()
const retryIndices = computed(() => new Set(view.value.retries.map((r) => r.index)))
const searchInput = ref<HTMLInputElement>()
const search = ref(''),
  filter = ref('all')
const states = computed(() => new Set(view.value.rows.flatMap((row) => row.statuses)))
const rows = computed(() =>
  view.value.rows.filter(
    (row) =>
      clipTitle(row.clip).toLowerCase().includes(search.value.trim().toLowerCase()) &&
      (filter.value === 'all' || row.statuses.some((s) => s === filter.value)),
  ),
)
function clear() {
  searchInput.value?.focus()
  search.value = ''
  filter.value = 'all'
}
const names = { landscape: 'Landscape', portrait: 'Portrait' }
</script>
<template>
  <section class="queue-table guide-details">
    <div class="queue-tools browse-tools">
      <div class="details-heading">
        <h2>Clip list</h2>
        <span :aria-live="busy ? 'off' : 'polite'"
          >{{ rows.length }} of {{ view.clips.length }}</span
        >
      </div>
      <label class="find"
        ><Search /><input
          ref="searchInput"
          v-model="search"
          type="search"
          placeholder="Find a clip in this export"
          aria-label="Find a clip"
      /></label>
      <label class="select"
        ><ListFilter /><select
          aria-label="Filter by status"
          v-model="filter"
          :disabled="view.phase === 'checking'"
        >
          <option value="all">All statuses</option>
          <option v-for="s in states" :key="s">{{ s }}</option>
          <option v-if="filter !== 'all' && ![...states].some((s) => s === filter)">
            {{ filter }}
          </option></select
        ><ChevronDown
      /></label>
    </div>
    <div v-if="rows.length" class="clip-list" :class="{ single: view.formats.length === 1 }">
      <div class="result labels">
        <span>Clip</span
        ><span v-for="format in view.formats" :key="format"
          ><component :is="format === 'portrait' ? Smartphone : Monitor" />{{ names[format] }}</span
        >
      </div>
      <div v-for="{ clip, statuses, indices } in rows" :key="clip.id" class="result item">
        <div class="clip">
          <ClipThumbnail :clip="clip" /><span class="caption"
            ><strong>{{ clipTitle(clip) }}</strong
            ><span>{{ clipDate(clip) }}</span></span
          >
        </div>
        <span
          v-for="(status, i) in statuses"
          :key="i"
          role="group"
          :aria-label="names[view.formats[i]] + ' · ' + status"
          :data-format="names[view.formats[i]]"
          class="status"
          :class="status"
        >
          <i v-if="status === 'Checking'" class="ghost" aria-hidden="true" />
          <template v-else
            ><Check v-if="['Ready', 'Verified', 'Saved'].includes(status)" />{{ status }}</template
          >
          <button
            v-if="view.phase === 'results' && retryIndices.has(indices[i])"
            class="plain row-retry"
            :disabled="busy"
            :aria-label="'Retry ' + view.formats[i] + ' · ' + clipTitle(clip)"
            @click="ask('retry', indices[i])"
          >
            Retry
          </button>
        </span>
      </div>
    </div>
    <div v-else class="sheet">
      <IllustratedState
        embedded
        kind="Empty"
        title="No matching clips"
        body="Try another title or status. Your export is unchanged."
        ><button @click="clear">Clear search and filters</button></IllustratedState
      >
    </div>
  </section>
</template>
