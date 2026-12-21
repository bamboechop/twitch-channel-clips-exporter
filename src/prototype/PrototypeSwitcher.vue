<script setup lang="ts">
import { RotateCcw, StepForward } from '@lucide/vue'
import { stages, steps } from './fixtures'
import { states } from './states'
defineProps<{ stage: string; loading: boolean }>()
const emit = defineEmits<{ scene: [string]; reset: []; finish: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', menu.value)
  menu.blur()
}
</script>
<template>
  <nav class="prototype-switch state-switch" aria-label="Design prototype">
    <span>Prototype</span>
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
