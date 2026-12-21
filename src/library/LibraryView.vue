<script setup lang="ts">
import { useApp } from '../app/context'
import IllustratedState from '../ui/IllustratedState.vue'
const formats = [
  { value: 'landscape', label: 'Landscape' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'both', label: 'Both formats' },
] as const
const { clip, busy, error, selected, prefs, changeFormat, reload, check } = useApp()
</script>
<template>
  <IllustratedState
    v-if="!busy && !clip"
    :kind="error ? 'Error' : 'Empty'"
    :title="error ? 'Could not load clips' : 'No clips found'"
    :body="error || 'Twitch returned no clips for your channel. Create a clip and check again.'"
    ><button @click="reload">Reload library</button></IllustratedState
  >
  <main v-else class="container workspace">
    <h1>Clip library</h1>
    <p class="muted">One clip from your channel</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="columns">
      <section class="panel">
        <div v-if="busy" class="clip-row" aria-label="Loading clip" role="status">
          <span class="checkbox-skeleton skeleton" /><span class="thumbnail skeleton" /><span
            class="skeleton line"
          />
        </div>
        <label v-else-if="clip" class="clip-row"
          ><input type="checkbox" v-model="selected" aria-label="Select clip" /><img
            class="thumbnail"
            :src="clip.thumbnail_url"
            alt=""
          /><span
            ><strong>{{ clip.title }}</strong
            ><small
              >Clipped by {{ clip.creator_name }} · {{ Math.round(clip.duration) }}s</small
            ></span
          ></label
        >
      </section>
      <aside class="panel summary">
        <h2>Your export</h2>
        <p>{{ selected ? '1 clip selected' : '0 clips selected' }}</p>
        <fieldset class="choices">
          <legend class="sr-only">Preferred format</legend>
          <label
            v-for="format in formats"
            :key="format.value"
            :class="{ chosen: prefs.format === format.value }"
          >
            <input
              type="radio"
              name="preferred-format"
              :checked="prefs.format === format.value"
              @change="changeFormat(format.value)"
            />{{ format.label }}
          </label>
        </fieldset>
        <button class="primary" :disabled="!selected || busy" @click="check">Review export</button>
      </aside>
    </div>
  </main>
</template>
