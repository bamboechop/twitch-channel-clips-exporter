<script setup lang="ts">
import { computed, ref } from 'vue'
import { RotateCcw, FolderCheck } from '@lucide/vue'
import { useApp } from '../app/context'
import ClipThumbnail from '../library/ClipThumbnail.vue'
import { clipTitle, clipDate } from '../library/clips'
const {
  ask,
  review: { view: v, busy, verifyFolder, folderName },
} = useApp()
const finished = ref(false)
const input = ref<HTMLInputElement>()
const count = computed(() => v.value.retries.length)
function picked() {
  const files = Array.from(input.value!.files ?? [])
  input.value!.value = ''
  if (files.length && finished.value) void verifyFolder(files)
}
</script>
<template>
  <template v-if="count">
    <div class="guide-missing">
      <div v-for="file in v.retries.slice(0, 3)" :key="file.index" class="clip">
        <ClipThumbnail :clip="file.clip" /><span class="caption"
          ><strong>{{ clipTitle(file.clip) }}</strong>
          <span>{{ file.format }} · {{ clipDate(file.clip) }}</span></span
        >
      </div>
    </div>
    <p class="guide-note">
      Retry individual formats in the clip list or retry all affected files. Verified copies stay
      untouched.
    </p>
    <div class="export-actions">
      <button class="primary" :disabled="busy" @click="ask('retry')">
        <RotateCcw />Retry {{ count }} {{ count === v.missing ? 'missing ' : ''
        }}{{ count === 1 ? 'file' : 'files' }}
      </button>
    </div>
  </template>
  <p v-if="v.unreadable" class="guide-note">
    Some files couldn’t be read. Restore folder access and recheck before retrying.
  </p>
  <template v-if="v.sent || v.saved">
    <template v-if="v.sent">
      <p v-if="!v.verified && !v.mismatched" class="guide-note">
        Wait for downloads to finish, then choose the folder containing your MP4s. Nothing is
        uploaded. Restore your browser settings when finished.
      </p>
      <label class="finished"
        ><input type="checkbox" v-model="finished" :disabled="busy" /> Browser downloads have
        finished</label
      >
      <input
        ref="input"
        type="file"
        webkitdirectory
        multiple
        hidden
        :disabled="busy || !finished"
        aria-label="Select download folder"
        @change="picked"
      />
    </template>
    <div class="export-actions">
      <button
        :disabled="busy || (!folderName && !finished)"
        :class="{
          primary: !count && !v.ready && !v.pendingVerification && v.verified !== v.overall,
        }"
        @click="folderName ? verifyFolder() : input?.click()"
      >
        <FolderCheck />{{ v.verified || v.mismatched ? 'Recheck folder' : 'Verify folder' }}
      </button>
    </div>
  </template>
</template>
