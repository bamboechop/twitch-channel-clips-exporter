<script setup lang="ts">
import { Check } from '@lucide/vue'
import { states, type StateKey } from './states'
import type { Clip } from './fixtures'
import Scene from './Scene.vue'
defineProps<{ info: (typeof states)[StateKey]; files: { clip: Clip; label: string }[] }>()
</script>
<template>
  <div class="state-steps">
    <section class="step-log">
      <h1 v-if="info !== states.nomatch">{{ info.area }}</h1>
      <ol>
        <li
          v-for="(label, i) in info.checks"
          :key="label"
          :class="{ past: i < info.at, present: i === info.at }"
        >
          <span v-if="i < info.at"><Check /></span>
          <slot v-else-if="i === info.at" name="symbol" />
          <span v-else>{{ i + 1 }}</span>
          {{ label }}
        </li>
      </ol>
    </section>
    <section class="step-task">
      <div v-if="files.length && info !== states.interrupted" class="step-thumbs">
        <Scene v-for="file in files.slice(0, 4)" :key="file.clip.id" :clip="file.clip" />
        <b v-if="files.length > 4">+{{ files.length - 4 }}</b>
      </div>
      <slot name="text" />
      <div v-if="info.kind === 'Loading'" class="state-track"></div>
      <slot name="context" />
      <p>{{ info.detail }}</p>
      <slot name="actions" />
    </section>
  </div>
</template>
