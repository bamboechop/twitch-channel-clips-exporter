<script setup lang="ts">
import { computed, ref } from 'vue'
import { Monitor, Smartphone, Layers, Files } from '@lucide/vue'
import { clips } from './fixtures'
import { qty } from './exportDemo'
import Scene from './Scene.vue'
const example = [
  { title: 'The final corner', clip: clips[0] },
  { title: 'Lost in the city', clip: clips[1] },
  { title: 'Found the cabin', clip: clips[4] },
]
const selected = ref(example.map(({ clip }) => clip.id))
const format = ref(2)
const count = computed(() =>
  example.reduce((total, { clip }) => {
    if (!selected.value.includes(clip.id)) return total
    return total + Number(format.value !== 1) + Number(format.value !== 0 && clip.portrait)
  }, 0),
)
</script>
<template>
  <div class="welcome-sample">
    <section>
      <h1>One export for<br /><em>all your clips.</em></h1>
      <p>
        Choose clips from your Twitch channel, download them together, then check your folder and
        retry just the missing files.
      </p>
      <slot />
    </section>
    <section class="sample-picker" aria-label="Sample export">
      <div class="sample-top">
        <h2>Try a sample export</h2>
        <button
          class="plain"
          @click="
            selected = selected.length === example.length ? [] : example.map(({ clip }) => clip.id)
          "
        >
          {{ selected.length === example.length ? 'Clear all' : 'Select all' }}
        </button>
      </div>
      <label v-for="{ clip, title } in example" :key="clip.id" class="sample-clip">
        <input type="checkbox" v-model="selected" :value="clip.id" />
        <Scene :clip="clip" />
        <span
          ><strong>{{ title }}</strong
          ><small>{{ clip.portrait ? 'Landscape and portrait' : 'Landscape only' }}</small></span
        >
      </label>
      <div class="sample-formats" role="group" aria-label="Sample format">
        <button
          v-for="(label, i) in ['Landscape', 'Portrait', 'Both']"
          :key="label"
          :aria-pressed="format === i"
          @click="format = i"
        >
          <component :is="[Monitor, Smartphone, Layers][i]" />{{ label }}
        </button>
      </div>
      <div class="sample-count" aria-live="polite">
        <span><Files />{{ qty(selected.length, 'clip') }} selected</span>
        <strong>{{ qty(count) }}</strong>
      </div>
    </section>
  </div>
</template>
