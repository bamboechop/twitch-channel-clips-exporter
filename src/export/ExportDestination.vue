<script setup lang="ts">
import { FolderOpen, FolderLock } from '@lucide/vue'
import { useApp } from '../app/context'
const { supportsFolder, folderName, pickerHint, denied, busy, choose, browser } = useApp().review
const path = /Firefox\//.test(navigator.userAgent)
  ? 'Firefox Settings › General › Files and Applications › Downloads'
  : /Edg\//.test(navigator.userAgent)
    ? 'Edge Settings › Downloads'
    : /Chrome\//.test(navigator.userAgent)
      ? 'Chrome Settings › Downloads'
      : 'your browser’s download settings'
</script>
<template>
  <section v-if="denied" class="destination folder-error">
    <strong role="alert"><FolderLock />Can’t save to this folder</strong>
    <p>Your browser blocked access. Choose an empty subfolder, such as Desktop › Clips.</p>
    <button :disabled="busy" @click="choose">Choose another folder</button>
    <button class="plain" :disabled="busy" @click="browser">Use browser downloads</button>
  </section>
  <section
    v-else
    class="destination"
    :class="supportsFolder ? 'picker-destination' : 'browser-destination'"
  >
    <template v-if="supportsFolder">
      <strong
        ><FolderOpen />{{ folderName || 'Browser downloads'
        }}<button class="plain" :disabled="busy" @click="choose">
          {{ folderName ? 'Change folder' : 'Choose folder' }}
        </button></strong
      >
      <p v-if="pickerHint" role="status">
        Destination unchanged. If your browser blocked a protected folder, try an empty subfolder
        such as Desktop › Clips.
      </p>
      <template v-if="folderName">
        <p>Each MP4 will be saved here and verified locally. Existing files are kept.</p>
        <button class="plain" :disabled="busy" @click="browser">Use browser downloads</button>
      </template>
      <template v-else>
        <p>Each video downloads separately. Use an empty subfolder.</p>
        <details>
          <summary>Change your download folder</summary>
          <p>
            Make an empty folder. Open {{ path }}. Note your settings, then choose the new folder
            and turn off individual save prompts.
          </p>
          <p>
            Allow multiple downloads if asked. Your browser handles filename conflicts. Restore your
            settings when all MP4s finish downloading.
          </p>
        </details>
      </template>
    </template>
    <template v-else>
      <strong><FolderOpen />Where should the videos go?</strong>
      <ol class="dest-steps">
        <li>Create an empty folder for these MP4s.</li>
        <li>Open {{ path }}. Note your settings, then choose the new folder.</li>
        <li>
          Turn off individual save prompts. Allow multiple downloads if asked. Your browser handles
          filename conflicts.
        </li>
        <li>Restore your settings once all downloads finish.</li>
      </ol>
    </template>
  </section>
</template>
