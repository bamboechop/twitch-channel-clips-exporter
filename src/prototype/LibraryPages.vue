<script setup lang="ts">
import { ChevronLeft, ChevronRight, Plus } from '@lucide/vue'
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
      ><span>{{ lib.layout === 2 ? 'at a time' : 'per page' }}</span></label
    >
    <template v-if="lib.layout === 2">
      <progress
        :max="lib.filtered.length"
        :value="lib.rows.length"
        aria-label="Clips shown"
      ></progress>
      <button v-if="lib.page < lib.pages" class="plain load-more" @click="lib.go(lib.page + 1)">
        <Plus />Load {{ Math.min(lib.size, lib.filtered.length - lib.rows.length) }} more
      </button>
      <span v-else>All shown</span>
    </template>
    <div v-else>
      <button
        class="plain"
        aria-label="Previous page"
        :disabled="lib.page === 1"
        @click="lib.go(lib.page - 1)"
      >
        <ChevronLeft />
      </button>
      <div v-if="lib.layout === 0" class="page-numbers">
        <button
          v-for="p in lib.pages"
          :key="p"
          class="plain"
          :aria-current="p === lib.page ? 'page' : undefined"
          :aria-label="'Page ' + p"
          @click="lib.go(p)"
        >
          {{ p }}
        </button>
      </div>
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
