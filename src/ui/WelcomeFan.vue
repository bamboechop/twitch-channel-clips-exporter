<script setup lang="ts">
import { t } from '../i18n'
import { ref } from 'vue'
const pinned = ref(false)
const images = Object.values(
  import.meta.glob<string>('./art/*.svg', { eager: true, query: '?url', import: 'default' }),
)
const positions = [-1, 0, 1, -2, 2]
</script>
<template>
  <button
    class="pile"
    :aria-label="t('common.illustration')"
    :aria-pressed="pinned"
    @click="pinned = !pinned"
    @keydown.esc="pinned = false"
  >
    <img
      v-for="(url, i) in images"
      :key="url"
      :src="url"
      alt=""
      width="160"
      height="90"
      class="scene"
      :style="{
        '--position': positions[i],
        '--spread': positions[i],
        '--distance': Math.abs(positions[i]),
        zIndex: 3 - Math.abs(positions[i]),
      }"
    />
  </button>
</template>
