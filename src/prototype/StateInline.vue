<script setup lang="ts">
import Scene from './Scene.vue'
import { states, type StateKey } from './states'
import type { Clip } from './fixtures'
defineProps<{ info: (typeof states)[StateKey]; files: { clip: Clip; label: string }[] }>()
</script>
<template>
  <div class="state-inline">
    <h1 v-if="info !== states.nomatch">{{ info.area }}</h1>
    <section class="sheet">
      <div class="inline-notice">
        <slot name="symbol" /><slot name="text" /><slot name="actions" />
      </div>
      <div v-if="info.kind === 'Loading'" class="state-track"></div>
      <p class="inline-hint">{{ info.detail }}</p>
      <div v-if="files.length" class="inline-list">
        <div v-for="file in files" :key="file.clip.id" class="item line">
          <Scene :clip="file.clip" />
          <span class="caption"
            ><strong>{{ file.clip.title }}</strong
            ><span>{{ file.clip.day }}</span></span
          >
          <span>{{ file.label }}</span>
        </div>
      </div>
      <div
        v-else-if="info.kind === 'Loading' && info.area !== 'Sign in'"
        class="inline-skeleton"
        aria-hidden="true"
      >
        <div class="line" v-for="i in 5" :key="i">
          <i /><span :style="{ width: [36, 26, 43, 30, 38][i - 1] + '%' }" /><b />
        </div>
      </div>
    </section>
  </div>
</template>
