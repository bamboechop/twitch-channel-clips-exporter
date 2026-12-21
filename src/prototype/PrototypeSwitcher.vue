<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, RotateCcw, StepForward } from '@lucide/vue'
import { stages, steps } from './fixtures'
import { states, variants } from './states'
const props = defineProps<{ stage: string; variant: number; loading: boolean }>()
const emit = defineEmits<{ scene: [string]; layout: [number]; reset: []; finish: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', menu.value)
  menu.blur()
}
function cycle(delta: number) {
  emit('layout', (props.variant + delta + variants.length) % variants.length)
}
function key(event: KeyboardEvent) {
  if (
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable],dialog')
  )
    return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    cycle(event.key === 'ArrowLeft' ? -1 : 1)
  }
}
onMounted(() => window.addEventListener('keydown', key))
onUnmounted(() => window.removeEventListener('keydown', key))
</script>
<template>
  <nav class="prototype-switch state-switch" aria-label="Design prototype">
    <span>Prototype</span>
    <button aria-label="Previous variant" @click="cycle(-1)"><ChevronLeft /></button>
    <b>{{ 'ABC'[variant] }} · {{ variants[variant] }}</b>
    <button aria-label="Next variant" @click="cycle(1)"><ChevronRight /></button>
    <select aria-label="Jump to sample screen" :value="stage" @change="jump">
      <optgroup v-for="group in ['Loading', 'Empty', 'Error']" :key="group" :label="group">
        <template v-for="(s, key) in states" :key="key">
          <option v-if="s.kind === group" :value="key">{{ s.label }}</option>
        </template>
      </optgroup>
      <optgroup label="Main screens">
        <option value="welcome">Welcome</option>
        <option v-for="(label, i) in stages" :key="label" :value="steps[i]">{{ label }}</option>
      </optgroup>
    </select>
    <button
      v-if="loading"
      title="Finish loading"
      aria-label="Finish loading"
      @click="emit('finish')"
    >
      <StepForward />
    </button>
    <button title="Reset demo" aria-label="Reset demo" @click="emit('reset')"><RotateCcw /></button>
  </nav>
</template>
