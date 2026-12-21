import { computed, onScopeDispose, readonly, ref, watch } from 'vue'
import type { useSession } from './useSession'
import type { useExportReview } from '../export/useExportReview'

// Only catalog entries can enter the history. Never interpolate API or filesystem data.
const catalog = {
  sent: ['info', 'Sent to browser. Check your downloads list.'],
  verified: ['success', 'All downloaded files verified locally.'],
  saved: ['success', 'Files saved and verified locally.'],
  pending: ['info', 'Files saved. Finish verification in this tab.'],
  mismatch: ['warning', 'Some files are missing or don’t match.'],
  unreadable: ['error', 'Some files could not be read. Check access.'],
  failed: ['error', 'Some transfers failed. Review the file list.'],
  incomplete: ['warning', 'Batch finished with outstanding checks or files.'],
  canceled: ['warning', 'Canceled. You can continue in this tab.'],
  continued: ['info', 'Continuing with remaining files.'],
  retried: ['info', 'Retry sent to browser. Check your downloads list.'],
  retriedSaved: ['success', 'Retried files saved and verified.'],
  offline: ['warning', 'Connection interrupted. Keep this tab open.'],
  online: ['success', 'Connection restored.'],
  blocked: ['error', 'Check folder access and free space.'],
  restored: ['success', 'Folder access restored.'],
  expiring: ['warning', 'Session ends within five minutes.'],
} as const
type Event = keyof typeof catalog
export function useActivity() {
  const events = ref<Event[]>([])
  const visible = ref(false)
  const open = ref(false)
  let paused = false
  let timer: ReturnType<typeof setTimeout> | undefined
  function dismiss() {
    clearTimeout(timer)
    visible.value = false
    paused = false
  }
  function resume() {
    clearTimeout(timer)
    paused = false
    if (visible.value) timer = setTimeout(dismiss, 5500)
  }
  function notify(event: Event) {
    events.value = [event, ...events.value].slice(0, 8)
    if (!open.value) visible.value = true
    if (!paused) resume()
  }
  function clear() {
    dismiss()
    open.value = false
    events.value = []
  }
  onScopeDispose(clear)
  return {
    messages: computed(() => events.value.map((key) => catalog[key])),
    alreadyAnnounced: computed(() =>
      ['offline', 'canceled', 'blocked', 'expiring', 'restored'].includes(events.value[0]),
    ),
    visible: readonly(visible),
    open,
    notify,
    clear,
    dismiss,
    resume,
    pause: () => {
      paused = true
      clearTimeout(timer)
    },
  }
}
export function sessionActivity(
  auth: ReturnType<typeof useSession>,
  review: ReturnType<typeof useExportReview>,
) {
  const activity = useActivity()
  const { notify } = activity
  watch(auth.expiring, (value) => {
    if (value && auth.login.value) notify('expiring')
  })
  watch(
    [
      () => !!auth.connection.value,
      () => review.view.value?.phase === 'offline' || !!review.view.value?.reconnecting,
    ],
    ([connection, offline], [hadConnectionError, wasOffline]) => {
      const lost = connection || offline
      if (lost === (hadConnectionError || wasOffline)) return
      const authRecovered = hadConnectionError && !connection
      if (!auth.login.value) return
      // A paused or discarded queue can leave the offline phase without a successful probe.
      if (lost) notify('offline')
      else if (authRecovered || review.view.value?.phase === 'download') notify('online')
    },
  )
  watch(review.denied, (denied) => {
    if (denied) notify('blocked')
    else if (review.folderName.value && review.view.value) notify('restored')
  })
  watch(
    review.view,
    (v, old) => {
      if (!v || !old) return
      if (v.blocked !== old.blocked) notify(v.blocked ? 'blocked' : 'restored')
      if (v.phase === old.phase) return
      if (v.phase === 'canceled') notify('canceled')
      if (v.phase === 'download' && ['canceled', 'blocked'].includes(old.phase)) notify('continued')
    },
    { flush: 'sync' },
  )
  watch(
    review.busy,
    (busy) => {
      const v = review.view.value
      if (busy || !v || v.phase !== 'results' || review.error.value || !v.outcome) return
      if (v.unreadable) return notify('unreadable')
      if (v.mismatched) return notify('mismatch')
      if (v.failed) return notify('failed')
      if (v.pendingVerification) return notify('pending')
      if (v.unresolved || v.lost || v.ready) return notify('incomplete')
      if (v.outcome === 'verification') return notify('verified')
      if (v.kind === 'retry') return notify(v.saved ? 'retriedSaved' : 'retried')
      notify(v.saved ? 'saved' : 'sent')
    },
    { flush: 'sync' },
  )
  return activity
}
