<script setup lang="ts">
import { t, number, clipsCount, files } from '../i18n'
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
  { value: 'landscape', label: 'common.landscape', icon: Monitor },
  { value: 'portrait', label: 'common.portrait', icon: Smartphone },
  { value: 'both', label: 'common.both', icon: Layers },
] as const
</script>
<template>
  <aside class="basket" :aria-label="t('library.basket')">
    <div class="library-summary" :inert="pending">
      <div class="summarytop">
        <strong>{{ t('library.basket') }}</strong>
        <span v-if="pending" class="ghost" aria-hidden="true"></span>
        <span v-else>{{ clipsCount(selectedCount) }}</span>
      </div>
      <p v-if="selectedCount > shown" class="hint">
        {{ t('library.outside', { n: number(selectedCount - shown) }) }}
      </p>
      <div class="seg" role="group" :aria-label="t('library.format')">
        <button
          v-for="format in formats"
          :key="format.value"
          :aria-pressed="prefs.format === format.value"
          @click="changeFormat(format.value)"
        >
          <component :is="format.icon" />{{ t(format.label)
          }}<Check v-if="prefs.format === format.value" />
        </button>
      </div>
      <div class="availability">
        <i v-if="pending" class="ghost" />
        <p v-else-if="!selectedCount">{{ t('library.selectPrompt') }}</p>
        <template v-else>
          <strong>{{ t('library.upTo', { files: files(possible) }) }}</strong>
          <p>
            {{
              prefs.format === 'landscape' ? t('library.estimate') : t('library.portraitEstimate')
            }}
          </p>
        </template>
      </div>
      <button
        class="primary"
        :disabled="loading || !selectedCount"
        @click="openReview($event.currentTarget as HTMLElement)"
      >
        {{ t('common.review') }} <ArrowRight />
      </button>
    </div>
  </aside>
</template>
