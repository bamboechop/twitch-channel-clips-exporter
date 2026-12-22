<script setup lang="ts">
import { t, number, quantity, localizeError } from '../i18n'
import { Pause, Play, Square, FolderLock } from '@lucide/vue'
import { useApp } from '../app/context'
const {
  ask,
  review: { view: v, folderName, pause, resume, continueRemaining, restoreAccess, busy },
} = useApp()
</script>
<template>
  <p class="guide-note" role="status">
    <template v-if="v.blocked"
      >{{ localizeError(v.issue) }} {{ t('transfer.check', { folder: folderName }) }}</template
    >
    <template v-else-if="v.phase === 'blocked'">{{
      t('transfer.continue', { folder: folderName })
    }}</template>
    <template v-else-if="v.phase === 'canceled'">{{ t('transfer.canceled') }}</template>
    <template v-else-if="v.phase === 'canceling'">{{ t('transfer.canceling') }}</template>
    <template v-else-if="v.phase === 'pausing'">{{ t('transfer.pausing') }}</template>
    <template v-else-if="v.phase === 'paused'">{{ t('transfer.paused') }}</template>
    <template v-else-if="v.phase === 'offline'">{{ t('transfer.offline') }}</template>
    <template v-else
      >{{ folderName ? t('transfer.saving', { folder: folderName }) : t('transfer.handoff') }}
      {{ t('transfer.open') }}</template
    >
  </p>
  <p
    v-if="
      !v.additionalBatch &&
      ['canceled', 'blocked'].includes(v.phase) &&
      (v.failed || v.unresolved || v.verified || v.mismatched)
    "
    class="guide-note"
  >
    {{
      t('transfer.counts', {
        verified: number(v.verified),
        failed: number(v.failed),
        unresolved: number(v.unresolved),
        issues: quantity('review.issues', v.mismatched),
      })
    }}
  </p>
  <div class="export-actions">
    <button v-if="v.blocked" class="primary" :disabled="busy" @click="restoreAccess">
      <FolderLock />{{ t('transfer.restore') }}
    </button>
    <button
      v-else-if="['canceled', 'blocked'].includes(v.phase)"
      class="primary"
      :disabled="busy"
      @click="continueRemaining"
    >
      <Play />{{ quantity('transfer.remaining', v.remaining) }}
    </button>
    <template v-else>
      <button
        class="primary"
        :disabled="['pausing', 'canceling'].includes(v.phase) || (v.phase === 'paused' && busy)"
        @click="$event.detail < 2 && (v.phase === 'paused' ? resume() : pause())"
      >
        <template v-if="v.phase === 'paused'"><Play />{{ t('transfer.resume') }}</template>
        <template v-else><Pause />{{ t('transfer.pause') }}</template>
      </button>
      <button :disabled="v.phase === 'canceling'" @click="ask('cancel')">
        <Square />{{ t('common.cancel') }}
      </button>
    </template>
  </div>
</template>
