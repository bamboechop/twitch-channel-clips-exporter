<script setup lang="ts">
import { FolderOpen } from '@lucide/vue'
import type { Flow } from './exportDemo'
defineProps<{ f: Flow }>()
</script>
<template>
  <section class="destination">
    <strong
      ><FolderOpen />{{ f.folder ? 'Clips · Sample folder' : 'Browser download folder' }}</strong
    >
    <p>Each video downloads separately. Use an empty subfolder for this export.</p>
    <button v-if="f.supportsFolder" @click="f.folder = !f.folder">
      {{ f.folder ? 'Use browser downloads' : 'Choose folder' }}
    </button>
    <details v-if="!f.folder">
      <summary>How to change your download folder</summary>
      <p>
        Open your browser settings in a new tab and search for Downloads. Note your current folder,
        then browse to an empty subfolder. Turn off prompts for individual files and restore your
        settings after the export.
      </p>
    </details>
  </section>
</template>
