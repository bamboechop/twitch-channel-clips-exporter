import { sessionActivity } from './activity'
import { ref, readonly, computed, inject, nextTick, provide, watch, type InjectionKey } from 'vue'
import { useSession } from './useSession'
import { usePreferences } from './preferences'
import { useInventory } from '../library/useInventory'
import { useClipLibrary } from '../library/useClipLibrary'
import { useExportReview } from '../export/useExportReview'

function createAppState() {
  const auth = useSession()
  const { prefs, update } = usePreferences()
  const inventory = useInventory()
  const library = useClipLibrary(inventory.clips, prefs, update)
  const review = useExportReview(auth.ended)
  const activity = sessionActivity(auth, review)
  const screen = computed(() =>
    auth.phase.value === 'authenticated'
      ? review.active.value
        ? 'review'
        : 'library'
      : auth.phase.value,
  )
  type Action = 'cancel' | 'back' | 'signout' | 'retry'
  const confirmation = ref<{ action: Action; index?: number }>()
  function ask(action: Action, index?: number) {
    if (confirmation.value) return
    if (action === 'signout' && !review.active.value) return auth.reset()
    if (action === 'back' && !(review.atRisk.value || review.busy.value)) return leave()
    if (
      action === 'retry' &&
      !review.view.value.retries.some(
        (r) =>
          (index === undefined || r.index === index) &&
          ['Missing', 'Mismatch'].includes(r.verification),
      )
    )
      return review.retry(index)
    review.hold()
    confirmation.value = { action, index }
  }
  function dismiss() {
    confirmation.value = undefined
    review.release()
  }
  function confirm() {
    const choice = confirmation.value
    if (!choice) return
    confirmation.value = undefined
    if (choice.action === 'signout') return auth.reset()
    if (choice.action === 'back') return leave()
    if (choice.action === 'cancel') review.cancel()
    review.release()
    if (choice.action === 'retry') void review.retry(choice.index)
  }
  let libraryScroll = 0
  let reviewTrigger: HTMLElement | undefined

  watch(
    auth.phase,
    (phase) => {
      if (phase === 'authenticated') void load()
      else {
        confirmation.value = undefined
        library.reset()
        inventory.reset()
        review.reset()
        activity.clear()
        reviewTrigger = undefined
      }
    },
    { flush: 'sync' },
  )
  function load(metadataOnly = false) {
    const session = auth.current.value
    if (session) return inventory.load(session, auth.ended, metadataOnly)
  }
  function refresh() {
    const session = auth.current.value
    if (session) return inventory.refresh(session, auth.ended)
  }
  function openReview(trigger: HTMLElement) {
    const session = auth.current.value
    const clips = library.selectedClips.value
    if (!session || !clips.length || review.active.value || inventory.loading.value) return
    libraryScroll = window.scrollY
    reviewTrigger = trigger
    void review.open(session, clips, prefs.value.format)
    void nextTick(() => window.scrollTo(0, 0))
  }
  async function leave() {
    review.reset()
    await nextTick()
    window.scrollTo(0, libraryScroll)
    reviewTrigger?.focus({ preventScroll: true })
    reviewTrigger = undefined
  }
  if (location.pathname === '/auth/callback') void auth.callback()
  return {
    screen,
    activity,
    login: auth.login,
    error: auth.error,
    connection: auth.connection,
    expiring: auth.expiring,
    connect: auth.connect,
    reset: auth.reset,
    cancelSignIn: auth.cancelSignIn,
    prefs,
    changeLanguage: (language: 'en' | 'de') => update({ language }),
    changeFormat: (format: typeof prefs.value.format) => update({ format }),
    inventory: {
      clips: inventory.clips,
      count: inventory.count,
      loading: inventory.loading,
      issues: inventory.issues,
      error: inventory.error,
      metadataFailed: inventory.metadataFailed,
      retry: () => load(),
      retryMetadata: () => load(true),
      refresh,
    },
    library,
    review,
    busy: review.busy,
    openReview,
    back: () => ask('back'),
    ask,
    confirmation: readonly(confirmation),
    dismiss,
    confirm,
  }
}
const key: InjectionKey<ReturnType<typeof createAppState>> = Symbol('exporter')
export function provideApp() {
  const state = createAppState()
  provide(key, state)
  return state
}
export function useApp() {
  const state = inject(key)
  if (!state) throw Error('Missing exporter context')
  return state
}
