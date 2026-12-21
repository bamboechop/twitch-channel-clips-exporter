<script setup lang="ts">
import { CheckCircle2, CircleAlert, History, Info, TriangleAlert, X } from '@lucide/vue'
import type { Flow } from './exportDemo'
defineProps<{ f: Flow }>()
const icons = { success: CheckCircle2, error: CircleAlert, info: Info, warning: TriangleAlert }
</script>
<template>
  <div
    v-if="f.visible && f.latest"
    class="demo-notice"
    :class="['notice-' + f.variant, f.latest.tone]"
    role="status"
  >
    <component :is="icons[f.latest.tone]" />
    <span>{{ f.latest.text }}</span>
    <button v-if="f.variant === 2" class="plain" @click="f.dialog = 'activity'">
      <History />Activity
    </button>
    <button class="plain" aria-label="Dismiss message" @click="f.visible = false"><X /></button>
  </div>
</template>
