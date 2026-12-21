<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/vue'
import { layouts, stages } from './fixtures'
const props = defineProps<{ variant: number; stage: number }>()
const emit = defineEmits<{ layout: [number]; scene: [number]; reset: [] }>()
function cycle(delta: number) {
  const index = (props.variant + delta + layouts.length) % layouts.length
  const url = new URL(location.href)
  url.searchParams.set('variant', 'ABC'[index])
  history.replaceState(null, '', url)
  emit('layout', index)
}
function key(e: KeyboardEvent) {
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable],dialog')
  )
    return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    cycle(e.key === 'ArrowRight' ? 1 : -1)
  }
}
onMounted(() => window.addEventListener('keydown', key))
onUnmounted(() => window.removeEventListener('keydown', key))
</script>
<template>
  <nav class="prototype-switch" aria-label="Design prototype">
    <span>Prototype</span>
    <button @click="cycle(-1)" aria-label="Previous layout"><ChevronLeft /></button>
    <b>{{ 'ABC'[variant] }} · {{ layouts[variant] }}</b>
    <button @click="cycle(1)" aria-label="Next layout"><ChevronRight /></button>
    <select
      aria-label="Jump to sample screen"
      :value="stage"
      @change="emit('scene', Number(($event.target as HTMLSelectElement).value))"
    >
      <option v-for="(label, i) in stages" :key="label" :value="i">{{ label }}</option>
    </select>
    <button title="Reset demo" aria-label="Reset demo" @click="emit('reset')"><RotateCcw /></button>
  </nav>
</template>
