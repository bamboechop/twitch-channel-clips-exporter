<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowRight,
  LoaderCircle,
  Search,
  RotateCcw,
  ShieldAlert,
  FolderLock,
  CircleAlert,
  Film,
  Smartphone,
  WifiOff,
} from '@lucide/vue'
import { states, type StateKey } from './states'
import StateInline from './StateInline.vue'
import StateIllustrated from './StateIllustrated.vue'
import StateSteps from './StateSteps.vue'
import { type Flow } from './exportDemo'
import { clips } from './fixtures'
const { scenario, variant, f } = defineProps<{ scenario: StateKey; variant: number; f: Flow }>()
const emit = defineEmits<{ go: [string, boolean] }>()
const info = computed(() => states[scenario])
const icon = computed(() =>
  info.value.kind === 'Loading'
    ? LoaderCircle
    : (
        {
          empty: Film,
          nomatch: Search,
          portrait: Smartphone,
          offline: WifiOff,
          folder: FolderLock,
          expired: ShieldAlert,
          declined: ShieldAlert,
        } as Record<string, typeof Film>
      )[scenario] || CircleAlert,
)
const files = computed(() => {
  if (scenario === 'interrupted')
    return f.missing.map((file) => ({ clip: file.clip, label: file.format }))
  if (scenario === 'partial') return clips.slice(0, 8).map((clip) => ({ clip, label: clip.game }))
  if (scenario === 'portrait') return f.selection.map((clip) => ({ clip, label: 'Landscape only' }))
  if (['preparing', 'folder', 'verifying'].includes(scenario))
    return f.selection.map((clip) => ({ clip, label: clip.game }))
  return []
})
</script>
<template>
  <component
    :is="scenario === 'nomatch' ? 'section' : 'main'"
    class="state-preview"
    :class="'state-' + info.kind.toLowerCase()"
  >
    <component
      :is="[StateInline, StateIllustrated, StateSteps][variant]"
      :info="info"
      :files="files"
    >
      <template #symbol
        ><span class="state-symbol"><component :is="icon" aria-hidden="true" /></span
      ></template>
      <template #text>
        <div class="state-message" :role="info.kind === 'Error' ? 'alert' : 'status'">
          <h2>{{ info.title }}</h2>
          <p>{{ info.body }}</p>
        </div>
      </template>
      <template #actions>
        <div class="state-actions">
          <button
            :class="{ primary: info.kind !== 'Loading' }"
            @click="emit('go', info.target, true)"
          >
            <RotateCcw v-if="['loading', 'retry'].includes(info.target)" />
            {{ info.action }}
            <ArrowRight v-if="['connecting', 'review'].includes(info.target)" />
          </button>
          <button v-if="'secondary' in info" class="plain" @click="emit('go', info.back, false)">
            {{ info.secondary }}
          </button>
        </div>
      </template>
      <template #context>
        <div v-if="scenario === 'interrupted'" class="state-files">
          <div v-for="file in files" :key="file.clip.id" class="state-file">
            <strong>{{ file.clip.title }}</strong
            ><span>{{ file.label }}</span>
          </div>
        </div>
      </template>
    </component>
  </component>
</template>
