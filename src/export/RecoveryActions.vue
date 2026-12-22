<script setup lang="ts">
import { t, quantity } from '../i18n'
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
          <span>{{ t('review.' + file.format) }} · {{ clipDate(file.clip) }}</span></span
        >
      </div>
    </div>
    <p class="guide-note">
      {{ t('folder.retry') }}
    </p>
    <div class="export-actions">
      <button class="primary" :disabled="busy" @click="ask('retry')">
        <RotateCcw />{{
          quantity(count === v.missing ? 'folder.retryMissing' : 'folder.retryFiles', count)
        }}
      </button>
    </div>
  </template>
  <p v-if="v.unreadable" class="guide-note">
    {{ t('folder.unreadable') }}
  </p>
  <template v-if="v.sent || v.saved">
    <template v-if="v.sent">
      <p v-if="!v.verified && !v.mismatched" class="guide-note">
        {{ t('folder.wait') }}
      </p>
      <label class="finished"
        ><input type="checkbox" v-model="finished" :disabled="busy" />
        {{ t('folder.finished') }}</label
      >
      <input
        ref="input"
        type="file"
        webkitdirectory
        multiple
        hidden
        :disabled="busy || !finished"
        :aria-label="t('folder.select')"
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
        <FolderCheck />{{ v.verified || v.mismatched ? t('folder.recheck') : t('folder.verify') }}
      </button>
    </div>
  </template>
</template>
