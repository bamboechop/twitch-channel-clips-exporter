<script setup lang="ts">
import { FolderOpen } from '@lucide/vue'
import { browserPath } from './finishing'
import type { Flow } from './exportDemo'
const { f } = defineProps<{ f: Flow }>()
function setFolder(folder: boolean) {
  f.folder = folder
  f.notify(folder ? 'Clips selected for this export.' : 'Using browser downloads.', 'success')
}
</script>
<template>
  <section
    class="destination"
    :class="f.supportsFolder ? 'picker-destination' : 'browser-destination'"
  >
    <template v-if="f.supportsFolder">
      <strong
        ><FolderOpen />{{ f.folder ? 'Clips' : 'Browser downloads' }}
        <button class="plain" @click="setFolder(!f.folder)">
          {{ f.folder ? 'Use browser' : 'Choose folder' }}
        </button></strong
      >
      <p>
        {{
          f.folder
            ? 'Each video goes to Clips. Existing files are kept.'
            : 'Each video downloads separately. Use an empty subfolder.'
        }}
      </p>
      <details v-if="!f.folder">
        <summary>Change your download folder</summary>
        <p>{{ browserPath }}</p>
        <p>
          Note the current folder, then choose an empty one. Disable prompts for individual files
          and restore your settings after the last download.
        </p>
      </details>
    </template>
    <template v-else>
      <strong><FolderOpen />Where should the videos go?</strong>
      <ol class="dest-steps">
        <li>Make an empty subfolder for these videos.</li>
        <li>Open {{ browserPath }}. Note your settings, then choose the new folder.</li>
        <li>Turn off individual prompts. Restore your settings when all downloads finish.</li>
      </ol>
    </template>
  </section>
</template>
