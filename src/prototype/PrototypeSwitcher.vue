<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import VariantControl from './VariantControl.vue'
import { RotateCcw, StepForward } from '@lucide/vue'
import { stages, steps } from './fixtures'
import { states } from './states'
const props = defineProps<{ stage: string; loading: boolean }>()
const variant = defineModel<number>({ required: true })
function key(e: KeyboardEvent) {
  if (
    e.altKey ||
    e.shiftKey ||
    e.ctrlKey ||
    e.metaKey ||
    (e.target as HTMLElement).closest('input,textarea,select,[contenteditable],.filter-drawer')
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    variant.value = (variant.value + (e.key === 'ArrowLeft' ? 2 : 1)) % 3
  }
}
onMounted(() => window.addEventListener('keydown', key))
onUnmounted(() => window.removeEventListener('keydown', key))
const emit = defineEmits<{ scene: [string]; reset: []; finish: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', menu.value)
  menu.value = props.stage
  menu.blur()
}
</script>
<template>
  <nav class="prototype-switch state-switch" aria-label="Design prototype">
    <span>Prototype</span>
    <VariantControl v-model="variant" />
    <select aria-label="Jump to sample screen" :value="stage" @change="jump">
      <optgroup label="Compare designs">
        <option value="help">How it works</option>
        <option value="browser">Browser downloads</option>
        <option value="picker">Folder picker</option>
        <option value="notices">Notifications</option>
        <option value="cancel">Cancel dialog</option>
        <option value="canceled">Canceled export</option>
        <option value="signout">Sign out dialog</option>
        <option value="leave">Leave tab</option>
      </optgroup>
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
