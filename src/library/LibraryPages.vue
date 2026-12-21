<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useApp } from '../app/context'
import type { Preferences } from '../app/preferences'

const {
  prefs,
  library: { start, page, pages, rows, sorted, go, size },
} = useApp()
defineProps<{ label: string; announce?: boolean }>()
</script>
<template>
  <nav class="library-pages" :aria-label="label">
    <span :aria-live="announce ? 'polite' : 'off'"
      >{{ rows.length ? start + 1 : 0 }}–{{ start + rows.length }} of {{ sorted.length }}</span
    >
    <label>
      <select
        aria-label="Clips per page"
        :value="prefs.pageSize"
        @change="
          size(Number(($event.target as HTMLSelectElement).value) as Preferences['pageSize'])
        "
      >
        <option v-for="count in [25, 50, 100]" :key="count" :value="count">
          {{ count }}
        </option></select
      ><span>per page</span>
    </label>
    <div>
      <button class="plain" aria-label="Previous page" :disabled="page === 1" @click="go(page - 1)">
        <ChevronLeft />
      </button>
      <label class="page-jump">
        <select
          aria-label="Jump to page"
          :value="page"
          @change="go(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="p in pages" :key="p" :value="p">{{ p }} of {{ pages }}</option>
        </select>
      </label>
      <button class="plain" aria-label="Next page" :disabled="page === pages" @click="go(page + 1)">
        <ChevronRight />
      </button>
    </div>
  </nav>
</template>
