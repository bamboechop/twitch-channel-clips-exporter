<script setup lang="ts">
import { useApp } from '../app/context'
const { review, back } = useApp()
const {
  clip,
  format,
  available,
  orientation,
  receipt,
  verification,
  busy,
  error,
  check,
  send,
  checkFile,
  choose,
} = review
function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void checkFile(file)
}
</script>
<template>
  <main class="container workspace">
    <button class="plain" :disabled="busy" @click="back">← Back to library</button>
    <h1>Clip list</h1>
    <div class="columns">
      <section class="panel">
        <div class="clip-row">
          <img class="thumbnail" :src="clip?.thumbnail_url" alt="" /><span
            ><strong>{{ clip?.title }}</strong
            ><small>{{ clip?.creator_name }}</small></span
          >
        </div>
      </section>
      <aside class="panel summary" aria-live="polite">
        <template v-if="receipt"
          ><h2>Sent to browser</h2>
          <p>{{ receipt.filename }}</p>
          <p>Once the download finishes, choose the saved MP4 to check its size and SHA-256.</p>
          <label
            >Verify local file<input
              type="file"
              accept=".mp4,video/mp4"
              :disabled="busy"
              @change="picked" /></label
          ><strong>{{ verification }}</strong></template
        >
        <template v-else
          ><img class="review-thumb" :src="clip?.thumbnail_url" alt="" />
          <h2>Review export</h2>
          <p>Choose one MP4 to download.</p>
          <p v-if="busy" class="check-status">
            {{ orientation ? 'Preparing MP4…' : 'Checking available formats…' }}
          </p>
          <template v-else-if="available"
            ><label
              v-for="f in (['landscape', 'portrait'] as const).filter(
                (f) => format === 'both' || format === f,
              )"
              :key="f"
              class="format"
              ><input
                :checked="orientation === f"
                @change="choose(f)"
                type="radio"
                :value="f"
                :disabled="!available.includes(f)"
              />{{ f === 'landscape' ? 'Landscape' : 'Portrait' }} ·
              {{ available.includes(f) ? 'Ready' : 'Unavailable' }}</label
            ></template
          ><button class="primary" :disabled="busy || !orientation" @click="send">
            Download MP4
          </button></template
        >
        <p v-if="error" role="alert">{{ error }}</p>
        <button v-if="error && !receipt" :disabled="busy" @click="check">
          Check availability again
        </button>
      </aside>
    </div>
  </main>
</template>
