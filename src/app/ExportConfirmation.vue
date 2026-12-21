<script setup lang="ts">
import { computed } from 'vue'
import { Square, LogOut, TriangleAlert, RotateCcw } from '@lucide/vue'
import ConfirmDialog from '../ui/ConfirmDialog.vue'
import { useApp } from './context'
const {
  confirmation,
  confirm,
  dismiss,
  review: { view: v, folderName },
} = useApp()
const choice = computed(() => {
  const state = v.value
  const action = confirmation.value!.action
  const active =
    (state.interrupted && !['canceled', 'blocked'].includes(state.phase)) ||
    state.phase === 'verify'
  if (action === 'cancel')
    return {
      title: 'Cancel this export?',
      icon: Square,
      description: state.remaining
        ? 'You can download the remaining files later while this tab and session stay open. Completed files stay untouched.' +
          (folderName.value ? '' : ' Your browser controls downloads already sent.')
        : 'All remaining transfers have finished. Close this dialog to review the results.',
      stay: !state.remaining
        ? 'Review results'
        : ['paused', 'pausing'].includes(state.phase)
          ? 'Stay paused'
          : 'Keep downloading',
      action: 'Cancel export',
      disabled: !state.remaining,
    }
  if (action === 'signout')
    return {
      title: active ? 'Stop and sign out?' : 'Sign out of this session?',
      icon: LogOut,
      description:
        (active ? 'This will stop the export. ' : '') +
        'Signing out ends your session and clears your selection, progress and receipts. Saved files stay on your device. Browser downloads may continue.',
      stay: 'Stay signed in',
      action: active ? 'Stop and sign out' : 'Sign out',
    }
  if (action === 'retry')
    return {
      title: 'Retry these downloads?',
      icon: RotateCcw,
      description:
        'Make sure you checked the correct folder and downloads have finished. Retrying creates new copies. Verified files stay untouched.',
      stay: 'Go back',
      action: 'Retry downloads',
    }
  return {
    title: 'Return to your library?',
    icon: TriangleAlert,
    description:
      'You’ll keep your clip selection. This will stop the export and discard its progress, unfinished files list and receipts. Saved files stay on your device.',
    stay: 'Keep progress',
    action: 'Return to library',
  }
})
</script>
<template>
  <ConfirmDialog v-bind="choice" @dismiss="dismiss" @confirm="confirm">
    <template #icon><component :is="choice.icon" /></template>
    <div v-if="v.interrupted" class="stop-counts">
      <strong v-if="v.additionalBatch">This batch</strong>
      <progress
        :max="v.total"
        :value="v.additionalBatch ? v.done : v.saved + v.sent"
        :aria-label="v.additionalBatch ? 'Current batch' : 'Overall transfers'"
      />
      <span v-if="v.additionalBatch">{{ v.done }} of {{ v.total }} processed</span>
      <span v-else>{{ v.saved + v.sent }} {{ folderName ? 'saved' : 'sent to browser' }}</span>
      <span>{{ v.remaining }} remaining</span>
      <p v-if="v.additionalBatch">Overall · {{ v.overallTransfers }} · {{ v.verified }} verified</p>
    </div>
  </ConfirmDialog>
</template>
<style scoped>
.stop-counts {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  flex-wrap: wrap;
  justify-content: space-between;
  font-size: 13px;
  color: var(--faint);
  margin: 18px auto;
}
.stop-counts :is(strong, p, progress) {
  flex: 0 0 100%;
}
.stop-counts:has(strong) {
  margin-block: 0;
}
progress {
  width: 100%;
  height: 8px;
  accent-color: var(--accent);
}
</style>
