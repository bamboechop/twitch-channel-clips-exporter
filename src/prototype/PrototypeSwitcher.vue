<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { RotateCcw, StepForward, ChevronLeft, ChevronRight } from '@lucide/vue'
import { layouts } from './library'
import { stages, steps } from './fixtures'
import { states } from './states'
const props = defineProps<{ stage: string; loading: boolean }>()
const layout = defineModel<number>('layout', { required: true })
const emit = defineEmits<{ scene: [string]; reset: []; finish: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', menu.value)
  menu.blur()
}
function cycle(delta: number) {
  layout.value = (layout.value + delta + layouts.length) % layouts.length
}
function key(e: KeyboardEvent) {
  if (
    !['library', 'large', 'nomatch'].includes(props.stage) ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    (e.target as HTMLElement).closest('input,textarea,select,dialog,[contenteditable]')
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    cycle(e.key === 'ArrowLeft' ? -1 : 1)
  }
}
onMounted(() => window.addEventListener('keydown', key))
onUnmounted(() => window.removeEventListener('keydown', key))
</script>
<template>
  <nav class="prototype-switch state-switch" aria-label="Design prototype">
    <span>Prototype</span>
    <template v-if="['library', 'large', 'nomatch'].includes(stage)">
      <button aria-label="Previous variant" @click="cycle(-1)"><ChevronLeft /></button>
      <b>{{ 'ABC'[layout] }} · {{ layouts[layout] }}</b>
      <button aria-label="Next variant" @click="cycle(1)"><ChevronRight /></button>
    </template>
    <select aria-label="Jump to sample screen" :value="stage" @change="jump">
      <optgroup v-for="group in ['Loading', 'Empty', 'Error']" :key="group" :label="group">
        <template v-for="(s, key) in states" :key="key">
          <option v-if="s.kind === group" :value="key">{{ s.label }}</option>
        </template>
      </optgroup>
      <optgroup label="Main screens">
        <option value="welcome">Welcome</option>
        <option value="large">Large library</option>
        <option value="preview">Clip preview</option>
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
