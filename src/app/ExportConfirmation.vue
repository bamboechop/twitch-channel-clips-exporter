<script setup lang="ts">
import { t, number, transfers } from '../i18n'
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
      title: t('confirm.cancel'),
      icon: Square,
      description: state.remaining
        ? t('confirm.later') + (folderName.value ? '' : ' ' + t('confirm.browser'))
        : t('confirm.finished'),
      stay: !state.remaining
        ? t('confirm.results')
        : ['paused', 'pausing'].includes(state.phase)
          ? t('confirm.paused')
          : t('confirm.keep'),
      action: t('confirm.stop'),
      disabled: !state.remaining,
    }
  if (action === 'signout')
    return {
      title: active ? t('confirm.stopSignOut') : t('confirm.signOut'),
      icon: LogOut,
      description: (active ? t('confirm.stopExport') + ' ' : '') + t('confirm.end'),
      stay: t('confirm.stay'),
      action: active ? t('confirm.signOutNow') : t('common.signOut'),
    }
  if (action === 'retry')
    return {
      title: t('confirm.retry'),
      icon: RotateCcw,
      description: t('confirm.duplicates'),
      stay: t('confirm.back'),
      action: t('confirm.retryNow'),
    }
  return {
    title: t('confirm.leave'),
    icon: TriangleAlert,
    description: t('confirm.discard'),
    stay: t('confirm.progress'),
    action: t('confirm.return'),
  }
})
</script>
<template>
  <ConfirmDialog v-bind="choice" @dismiss="dismiss" @confirm="confirm">
    <template #icon><component :is="choice.icon" /></template>
    <div v-if="v.interrupted" class="stop-counts">
      <strong v-if="v.additionalBatch">{{ t('review.thisBatch') }}</strong>
      <progress
        :max="v.total"
        :value="v.additionalBatch ? v.done : v.saved + v.sent"
        :aria-label="v.additionalBatch ? t('review.batch') : t('confirm.total')"
      />
      <span v-if="v.additionalBatch">{{
        t('review.processed', { done: number(v.done), total: number(v.total) })
      }}</span>
      <span v-else
        >{{ number(v.saved + v.sent) }}
        {{ folderName ? t('common.saved') : t('common.sent') }}</span
      >
      <span>{{ t('confirm.remaining', { n: number(v.remaining) }) }}</span>
      <p v-if="v.additionalBatch">
        {{
          t('confirm.overall', {
            summary: transfers(v.saved + v.sent, v.scheduled, !!folderName),
            verified: number(v.verified),
          })
        }}
      </p>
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
