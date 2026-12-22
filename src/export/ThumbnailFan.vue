<script setup lang="ts">
import { t } from '../i18n'
import { computed, ref } from 'vue'
import type { Clip } from '../library/clips'
import Scene from '../library/ClipThumbnail.vue'
const { selection } = defineProps<{ selection: readonly Clip[] }>()
const pinned = ref(false)
const cards = computed(() => {
  const clips = selection.slice(0, 5)
  const middle = (Math.min(clips.length, 3) - 1) / 2
  // Keep the first three in the same relative order as the stack opens.
  return clips.map((clip, i) => {
    const position = i < 3 ? i - middle : i === 3 ? -2 : 2
    return {
      clip,
      style: {
        '--position': position,
        '--spread': position + (clips.length === 4 ? 0.5 : 0),
        '--distance': Math.abs(position),
        zIndex: 3 - Math.ceil(Math.abs(position)),
      },
    }
  })
})
</script>
<template>
  <component
    :is="cards.length > 1 ? 'button' : 'div'"
    class="pile"
    :aria-label="cards.length > 1 ? t('review.spread') : undefined"
    :aria-pressed="cards.length > 1 ? pinned : undefined"
    @click="pinned = !pinned"
    @keydown.esc="pinned = false"
  >
    <Scene
      v-for="{ clip, style } in cards"
      :key="clip.id"
      :clip="clip"
      :style="style"
      aria-hidden="true"
    />
  </component>
</template>
