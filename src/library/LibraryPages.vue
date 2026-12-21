<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useApp } from '../app/context'
import type { Preferences } from '../app/preferences'

const {
  prefs,
  library: { range, page, pages, go, size },
} = useApp()
defineProps<{ label: string }>()
const emit = defineEmits<{ navigate: [source: HTMLElement] }>()
function changePage(event: Event, target: number) {
  go(target)
  emit('navigate', event.currentTarget as HTMLElement)
}
function changeSize(event: Event) {
  const select = event.currentTarget as HTMLSelectElement
  size(Number(select.value) as Preferences['pageSize'])
  emit('navigate', select)
}
</script>
<template>
  <nav class="library-pages" :aria-label="label">
    <span>{{ range }}</span>
    <label>
      <select aria-label="Clips per page" :value="prefs.pageSize" @change="changeSize">
        <option v-for="count in [25, 50, 100]" :key="count" :value="count">
          {{ count }}
        </option></select
      ><span>per page</span>
    </label>
    <div>
      <button
        class="plain"
        aria-label="Previous page"
        :disabled="page === 1"
        @click="changePage($event, page - 1)"
      >
        <ChevronLeft />
      </button>
      <label class="page-jump">
        <select
          aria-label="Jump to page"
          :value="page"
          @change="changePage($event, Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="p in pages" :key="p" :value="p">{{ p }} of {{ pages }}</option>
        </select>
      </label>
      <button
        class="plain"
        aria-label="Next page"
        :disabled="page === pages"
        @click="changePage($event, page + 1)"
      >
        <ChevronRight />
      </button>
    </div>
  </nav>
</template>
