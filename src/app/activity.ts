import { t } from '../i18n'
import { computed, onScopeDispose, readonly, ref, watch } from 'vue'
import type { useSession } from './useSession'
import type { useExportReview } from '../export/useExportReview'

// Only catalog entries can enter the history. Never interpolate API or filesystem data.
// The optional third field replaces time-sensitive instructions in session history.
const exportMessages = {
  sent: ['info', 'activity.sent', 'activity.sentHistory'],
  verified: ['success', 'activity.verified'],
  saved: ['success', 'activity.saved'],
  pending: ['info', 'activity.pending', 'activity.pendingHistory'],
  mismatch: ['warning', 'activity.mismatch', 'activity.mismatchHistory'],
  unreadable: ['error', 'activity.unreadable', 'activity.unreadableHistory'],
  failed: ['error', 'activity.failed', 'activity.failedHistory'],
  incomplete: ['warning', 'activity.incomplete'],
  canceled: ['warning', 'activity.canceled', 'activity.canceledHistory'],
  continued: ['info', 'activity.continued', 'activity.continuedHistory'],
  retried: ['info', 'activity.retried', 'activity.retriedHistory'],
  retriedSaved: ['success', 'activity.retriedSaved'],
  blocked: ['error', 'activity.blocked', 'activity.blockedHistory'],
  restored: ['success', 'activity.restored'],
} as const
const catalog = {
  ...exportMessages,
  offline: ['warning', 'activity.offline', 'activity.offlineHistory'],
  online: ['success', 'activity.online'],
  expiring: ['warning', 'activity.expiring'],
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
  function dismissExport() {
    if (events.value[0] in exportMessages) dismiss()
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
    latest: computed(() => {
      const entry = catalog[events.value[0]]
      return entry && ([entry[0], t(entry[1])] as const)
    }),
    messages: computed(() =>
      events.value.map((key) => {
        const [tone, text, history] = catalog[key]
        return [tone, t(history ?? text)] as const
      }),
    ),
    alreadyAnnounced: computed(() =>
      ['offline', 'canceled', 'blocked', 'expiring', 'restored'].includes(events.value[0]),
    ),
    visible: readonly(visible),
    open,
    notify,
    clear,
    dismiss,
    dismissExport,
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
      if (!v) return activity.dismissExport()
      if (!old) return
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
