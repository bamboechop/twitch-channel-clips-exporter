<script setup lang="ts">
import { ref } from 'vue'
import { ChevronDown, ShieldCheck } from '@lucide/vue'
import { clips } from './fixtures'
import ThumbnailFan from './ThumbnailFan.vue'
defineEmits<{ connect: [] }>()
const expanded = ref(false)
</script>
<template>
  <main class="landing">
    <div class="welcome-simple">
      <div class="welcome-fan"><ThumbnailFan :selection="clips" /></div>
      <h1>Download your <em>Twitch clips.</em></h1>
      <p>
        Pick a date range or grab your entire channel’s clip library. Save landscape videos, portrait
        versions, or both.
      </p>
      <div class="connect-area">
        <button class="primary twitch-connect" @click="$emit('connect')">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
            <path
              fill-rule="evenodd"
              d="M5 1 1.5 4.5V20H7v3l3-3h4.5l8-8V1zm1.5 1.6H21v8.7l-4 4h-4L9.5 19v-3.7h-3z"
            />
            <path d="M11 5.5h1.7v5H11zm5 0h1.7v5H16z" />
          </svg>
          Sign in with Twitch
        </button>
        <button
          class="plain permission-toggle"
          :aria-expanded="expanded"
          aria-controls="permission-info"
          @click="expanded = !expanded"
        >
          <ShieldCheck />Why does Twitch ask to manage clips?<ChevronDown />
        </button>
        <p v-show="expanded" id="permission-info">
          Twitch bundles clip downloads and clip creation under one permission. Channel Clips
          Exporter only reads your channel’s clips and requests downloads you choose. It never
          creates or edits clips.
        </p>
      </div>
    </div>
    <footer>
      <span>Independent tool for Twitch broadcasters</span>
      <span>Videos go straight to your device</span>
    </footer>
  </main>
</template>
