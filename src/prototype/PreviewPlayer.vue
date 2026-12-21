<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { Play, Pause, RotateCcw, Maximize, Minimize } from '@lucide/vue'
import Scene from './Scene.vue'
import type { Clip } from './fixtures'
const { clip } = defineProps<{ clip: Clip }>()
const player = ref<HTMLElement>()
const time = ref(0)
const playing = ref(false)
const full = ref(false)
const ended = computed(() => time.value >= clip.seconds)
const clock = computed(
  () => Math.floor(time.value / 60) + ':' + String(Math.floor(time.value % 60)).padStart(2, '0'),
)
const label = computed(() => (playing.value ? 'Pause' : ended.value ? 'Replay' : 'Play'))
let timer: number
let previous = 0
function pause() {
  playing.value = false
  clearInterval(timer)
}
function toggle() {
  if (playing.value) return pause()
  if (ended.value) time.value = 0
  previous = performance.now()
  playing.value = true
  timer = window.setInterval(() => {
    const now = performance.now()
    time.value = Math.min(clip.seconds, time.value + (now - previous) / 1000)
    previous = now
    if (ended.value) pause()
  }, 62)
}
async function expand() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await player.value?.requestFullscreen()
}
function syncFullscreen() {
  full.value = document.fullscreenElement === player.value
}
onUnmounted(pause)
</script>
<template>
  <div ref="player" class="sample-player" @fullscreenchange="syncFullscreen">
    <button class="plain player-image" :aria-label="label + ' sample'" @click="toggle">
      <Scene :clip="clip" :time="time" />
      <span class="sample-tag">Sample playback</span>
      <span v-if="!playing" class="big-play">
        <RotateCcw v-if="ended" /><Play v-else fill="currentColor" />
      </span>
    </button>
    <div class="player-controls">
      <button class="plain" :aria-label="label" @click="toggle">
        <Pause v-if="playing" fill="currentColor" /><RotateCcw v-else-if="ended" /><Play
          v-else
          fill="currentColor"
        />
      </button>
      <span>{{ clock }} / {{ clip.duration }}</span>
      <input
        type="range"
        min="0"
        :max="clip.seconds"
        step="0.1"
        v-model.number="time"
        aria-label="Seek"
        :aria-valuetext="clock"
      />
      <button
        v-if="player?.requestFullscreen"
        class="plain"
        :aria-label="full ? 'Exit fullscreen' : 'Fullscreen'"
        @click="expand"
      >
        <Minimize v-if="full" /><Maximize v-else />
      </button>
    </div>
  </div>
</template>
