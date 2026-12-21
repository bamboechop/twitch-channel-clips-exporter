<script setup lang="ts">
import { CalendarRange, FolderCheck, Download } from '@lucide/vue'
import Valley from './Valley.vue'
</script>
<template>
  <div class="welcome-scene">
    <Valley />
    <section class="scene-login">
      <h1>Connect your channel</h1>
      <p>Save your Twitch clips to your computer.</p>
      <ul>
        <li><CalendarRange />Find clips by date, game or views</li>
        <li><Download />Download one clip or your whole library</li>
        <li><FolderCheck />Check your files and retry missed clips</li>
      </ul>
      <slot />
    </section>
  </div>
</template>
