<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import type { Library } from './library'
defineProps<{ lib: Library }>()
</script>
<template>
  <nav class="library-pages" aria-label="Clip pages">
    <span aria-live="polite"
      >{{ lib.start + 1 }}–{{ lib.start + lib.rows.length }} of {{ lib.filtered.length }}</span
    >
    <label
      ><select aria-label="Clips per page" v-model="lib.size">
        <option v-for="size in [25, 50, 100]" :key="size" :value="size">{{ size }}</option></select
      ><span>per page</span></label
    >
    <div>
      <button
        class="plain"
        aria-label="Previous page"
        :disabled="lib.page === 1"
        @click="lib.go(lib.page - 1)"
      >
        <ChevronLeft />
      </button>
      <label class="page-jump"
        ><select
          aria-label="Jump to page"
          :value="lib.page"
          @change="lib.go(Number(($event.target as HTMLSelectElement).value))"
        >
          <option v-for="p in lib.pages" :key="p" :value="p">{{ p }} of {{ lib.pages }}</option>
        </select></label
      >
      <button
        class="plain"
        aria-label="Next page"
        :disabled="lib.page === lib.pages"
        @click="lib.go(lib.page + 1)"
      >
        <ChevronRight />
      </button>
    </div>
  </nav>
</template>
