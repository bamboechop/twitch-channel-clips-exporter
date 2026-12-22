<script setup lang="ts">
import { t } from '../i18n'
import { FolderOpen, FolderLock } from '@lucide/vue'
import { useApp } from '../app/context'
const { supportsFolder, folderName, pickerHint, denied, busy, choose, browser } = useApp().review
import { downloadSettings as path } from '../ui/downloadSettings'
</script>
<template>
  <section v-if="denied" class="destination folder-error">
    <strong role="alert"><FolderLock />{{ t('review.blocked') }}</strong>
    <p>{{ t('folder.denied') }}</p>
    <button :disabled="busy" @click="choose">{{ t('folder.another') }}</button>
    <button class="plain" :disabled="busy" @click="browser">{{ t('folder.browser') }}</button>
  </section>
  <section
    v-else
    class="destination"
    :class="supportsFolder ? 'picker-destination' : 'browser-destination'"
  >
    <template v-if="supportsFolder">
      <strong
        ><FolderOpen />{{ folderName || t('folder.downloads')
        }}<button class="plain" :disabled="busy" @click="choose">
          {{ folderName ? t('folder.change') : t('folder.choose') }}
        </button></strong
      >
      <p v-if="pickerHint" role="status">
        {{ t('folder.unchanged') }}
      </p>
      <template v-if="folderName">
        <p>{{ t('folder.direct') }}</p>
        <button class="plain" :disabled="busy" @click="browser">{{ t('folder.browser') }}</button>
      </template>
      <template v-else>
        <p>{{ t('folder.individual') }}</p>
        <details>
          <summary>{{ t('folder.how') }}</summary>
          <p>
            {{ t('folder.setup', { path }) }}
          </p>
          <p>
            {{ t('folder.allow') }}
          </p>
        </details>
      </template>
    </template>
    <template v-else>
      <strong><FolderOpen />{{ t('folder.where') }}</strong>
      <ol class="dest-steps">
        <li>{{ t('folder.create') }}</li>
        <li>{{ t('folder.open', { path }) }}</li>
        <li>
          {{ t('folder.prompts') }}
        </li>
        <li>{{ t('folder.restore') }}</li>
      </ol>
    </template>
  </section>
</template>
