<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, RotateCcw } from '@lucide/vue'
import { layouts, stages } from './fixtures'
const props = defineProps<{ variant: number; stage: number }>()
const emit = defineEmits<{ layout: [number]; scene: [number]; reset: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', Number(menu.value))
  menu.blur()
}
function cycle(delta: number) {
  const index = (props.variant + delta + layouts.length) % layouts.length
  emit('layout', index)
}
function key(e: KeyboardEvent) {
  if (
    props.stage !== -1 ||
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
    <template v-if="stage === -1">
      <button @click="cycle(-1)" aria-label="Previous layout"><ChevronLeft /></button>
      <b>{{ 'ABC'[variant] }} · {{ layouts[variant] }}</b>
      <button @click="cycle(1)" aria-label="Next layout"><ChevronRight /></button>
    </template>
    <select aria-label="Jump to sample screen" :value="stage" @change="jump">
      <option :value="-1">Welcome</option>
      <option v-for="(label, i) in stages" :key="label" :value="i">{{ label }}</option>
    </select>
    <button title="Reset demo" aria-label="Reset demo" @click="emit('reset')"><RotateCcw /></button>
  </nav>
</template>
