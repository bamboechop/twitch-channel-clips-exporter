<script setup lang="ts">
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
      >{{ v.issue }} Check access to the original folder, {{ folderName }}, to continue.</template
    >
    <template v-else-if="v.phase === 'blocked'"
      >Continue to save the remaining files in {{ folderName }}.</template
    >
    <template v-else-if="v.phase === 'canceled'"
      >Continue while this tab and session stay open. Completed files will be skipped.</template
    >
    <template v-else-if="v.phase === 'canceling'"
      >Waiting for the current operation to stop. Completed files stay untouched.</template
    >
    <template v-else-if="v.phase === 'pausing'"
      >Waiting for the current file to finish. No more files will start.</template
    >
    <template v-else-if="v.phase === 'paused'"
      >Resume when you’re ready. Keep this tab open.</template
    >
    <template v-else-if="v.phase === 'offline'"
      >We’ll continue once Twitch confirms your connection and your destination is available. Pause
      to stay stopped.</template
    >
    <template v-else
      >{{
        folderName
          ? 'Saving to ' + folderName + '.'
          : 'Progress ends at browser handoff. Check your browser for disk progress.'
      }}
      Keep this tab open.</template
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
    {{ v.verified }} verified · {{ v.failed }} failed · {{ v.unresolved }} unresolved ·
    {{ v.mismatched }} verification issues
  </p>
  <div class="export-actions">
    <button v-if="v.blocked" class="primary" :disabled="busy" @click="restoreAccess">
      <FolderLock />Check folder access
    </button>
    <button
      v-else-if="['canceled', 'blocked'].includes(v.phase)"
      class="primary"
      :disabled="busy"
      @click="continueRemaining"
    >
      <Play />Download {{ v.remaining }} remaining {{ v.remaining === 1 ? 'file' : 'files' }}
    </button>
    <template v-else>
      <button
        class="primary"
        :disabled="['pausing', 'canceling'].includes(v.phase) || (v.phase === 'paused' && busy)"
        @click="$event.detail < 2 && (v.phase === 'paused' ? resume() : pause())"
      >
        <template v-if="v.phase === 'paused'"><Play />Resume</template>
        <template v-else><Pause />Pause</template>
      </button>
      <button :disabled="v.phase === 'canceling'" @click="ask('cancel')"><Square />Cancel</button>
    </template>
  </div>
</template>
