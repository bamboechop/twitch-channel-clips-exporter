<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Check, Layers, Monitor, Smartphone } from '@lucide/vue'
import { useApp } from '../app/context'
const {
  library: { selectedCount, shown },
  inventory: { loading, clips },
  prefs,
  changeFormat,
  openReview,
} = useApp()
const pending = computed(() => loading.value && !clips.value.length)
const possible = computed(() => selectedCount.value * (prefs.value.format === 'both' ? 2 : 1))
const formats = [
  { value: 'landscape', label: 'Landscape', icon: Monitor },
  { value: 'portrait', label: 'Portrait', icon: Smartphone },
  { value: 'both', label: 'Both formats', icon: Layers },
] as const
</script>
<template>
  <aside class="basket" aria-label="Your export">
    <div class="library-summary" :inert="pending">
      <div class="summarytop">
        <strong>Your export</strong>
        <span v-if="pending" class="ghost" aria-hidden="true"></span>
        <span v-else>{{ selectedCount }} {{ selectedCount === 1 ? 'clip' : 'clips' }}</span>
      </div>
      <p v-if="selectedCount > shown" class="hint">
        {{ selectedCount - shown }} outside current filters
      </p>
      <div class="seg" role="group" aria-label="Preferred format">
        <button
          v-for="format in formats"
          :key="format.value"
          :aria-pressed="prefs.format === format.value"
          @click="changeFormat(format.value)"
        >
          <component :is="format.icon" />{{ format.label
          }}<Check v-if="prefs.format === format.value" />
        </button>
      </div>
      <div class="availability">
        <i v-if="pending" class="ghost" />
        <p v-else-if="!selectedCount">Select clips to review your export.</p>
        <template v-else>
          <strong>Up to {{ possible }} {{ possible === 1 ? 'file' : 'files' }}</strong>
          <p>
            {{
              prefs.format === 'landscape'
                ? 'We’ll confirm availability at review.'
                : 'Some clips have no portrait version. Review shows the exact count.'
            }}
          </p>
        </template>
      </div>
      <p v-if="selectedCount > 1" id="multi-clip-note" class="hint">
        Multi-clip export is coming in Phase 3.
      </p>
      <button
        class="primary"
        :disabled="loading || selectedCount !== 1"
        :aria-describedby="selectedCount > 1 ? 'multi-clip-note' : undefined"
        @click="openReview($event.currentTarget as HTMLElement)"
      >
        Review export <ArrowRight />
      </button>
    </div>
  </aside>
</template>
