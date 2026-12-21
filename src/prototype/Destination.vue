<script setup lang="ts">
import { FolderOpen, ArrowRight, Check, Globe, ChevronRight } from '@lucide/vue'
import { browserPath } from './finishing'
import type { Flow } from './exportDemo'
const { f } = defineProps<{ f: Flow }>()
function setFolder(folder: boolean) {
  f.folder = folder
  f.notify(folder ? 'Clips selected for this export.' : 'Using browser downloads.', 'success')
}
</script>
<template>
  <section class="destination" :class="'dest-' + f.variant">
    <template v-if="f.variant === 0">
      <strong
        ><FolderOpen />{{ f.folder ? 'Clips' : 'Browser downloads' }}
        <button v-if="f.supportsFolder" class="plain" @click="setFolder(!f.folder)">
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
    <template v-else-if="f.variant === 1">
      <strong><FolderOpen />Where should the videos go?</strong>
      <div v-if="f.supportsFolder" class="dest-choice">
        <button :aria-pressed="!f.folder" @click="setFolder(false)"><Globe />Browser</button>
        <button :aria-pressed="f.folder" @click="setFolder(true)">
          <FolderOpen />{{ f.folder ? 'Clips' : 'Choose folder' }}
        </button>
      </div>
      <p v-if="f.folder" class="folder-ready">
        <Check />Clips is ready. Existing files will be kept.
      </p>
      <ol v-else class="dest-steps">
        <li>Make an empty subfolder for these videos.</li>
        <li>Open {{ browserPath }}. Note your settings, then choose the new folder.</li>
        <li>Turn off individual prompts. Restore your settings when all downloads finish.</li>
      </ol>
    </template>
    <template v-else>
      <button class="destination-link plain" @click="f.dialog = 'destination'">
        <FolderOpen /><span
          ><small>Save to</small>{{ f.folder ? 'Clips' : 'Browser downloads' }}</span
        ><ChevronRight />
      </button>
      <p>
        {{
          f.folder
            ? 'Existing files stay untouched.'
            : 'Use an empty folder for individual MP4 files.'
        }}
      </p>
      <button class="plain" @click="f.dialog = 'destination'">
        {{ f.supportsFolder && !f.folder ? 'Choose folder' : 'Manage destination' }} <ArrowRight />
      </button>
    </template>
  </section>
</template>
