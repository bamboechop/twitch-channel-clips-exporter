<script setup lang="ts">
import { clips } from './fixtures'
import ThumbnailFan from './ThumbnailFan.vue'
</script>
<template>
  <div class="welcome-simple">
    <div class="welcome-fan"><ThumbnailFan :selection="clips" /></div>
    <h1>Download your <em>Twitch clips.</em></h1>
    <p>
      Pick a date range or grab your entire channel’s clip library. Save landscape videos, portrait
      versions, or both.
    </p>
    <slot />
  </div>
</template>
