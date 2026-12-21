<script setup lang="ts">
import { RotateCcw } from '@lucide/vue'
import { stages } from './fixtures'
defineProps<{ stage: number }>()
const emit = defineEmits<{ scene: [number]; reset: [] }>()
function jump(event: Event) {
  const menu = event.target as HTMLSelectElement
  emit('scene', Number(menu.value))
  menu.blur()
}
</script>
<template>
  <nav class="prototype-switch" aria-label="Design prototype">
    <span>Prototype</span>
    <select aria-label="Jump to sample screen" :value="stage" @change="jump">
      <option :value="-1">Welcome</option>
      <option v-for="(label, i) in stages" :key="label" :value="i">{{ label }}</option>
    </select>
    <button title="Reset demo" aria-label="Reset demo" @click="emit('reset')"><RotateCcw /></button>
  </nav>
</template>
