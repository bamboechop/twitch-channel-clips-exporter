<script setup lang="ts">
import { computed, watch } from 'vue'
const { variant } = defineProps<{ variant: number }>()
const marks = [
  '<rect width="36" height="36" rx="10" fill="#8c55fa"/><path d="M8 11a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4H8z" fill="#fff"/><path d="M14 9l-3 6m11-6-3 6" stroke="#8c55fa" stroke-width="2.6"/><path d="M9 18v7a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-7m-9 0v9m-4-4 4 4 4-4" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  '<rect width="36" height="36" rx="10" fill="#6435cc"/><path d="M6 9h12v3h12v16H6z" fill="#b799ff"/><path fill="#f3edff" d="M5 15h26l-2 13H7z"/><path d="m15 17 7 4-7 4z" fill="#6435cc"/>',
  '<rect width="36" height="36" rx="10" fill="#37235e"/><rect x="7" y="6" width="22" height="19" rx="5" fill="#a87bff"/><path d="M18 11v10m-4-4 4 4 4-4M10 29h16" stroke="white" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>',
]
const svg = computed(
  () =>
    '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36" fill="none">' +
    marks[variant] +
    '</svg>',
)
watch(
  svg,
  (icon) => {
    const link =
      document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link')
    link.rel = 'icon'
    link.href = 'data:image/svg+xml,' + encodeURIComponent(icon)
    document.head.append(link)
  },
  { immediate: true },
)
</script>
<template><span class="demo-mark" aria-hidden="true" v-html="svg" /></template>
