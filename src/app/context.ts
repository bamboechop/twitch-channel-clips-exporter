import { computed, inject, nextTick, provide, watch, type InjectionKey } from 'vue'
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
  const screen = computed(() =>
    auth.phase.value === 'authenticated'
      ? review.active.value
        ? 'review'
        : 'library'
      : auth.phase.value,
  )
  let libraryScroll = 0
  let reviewTrigger: HTMLElement | undefined

  watch(
    auth.phase,
    (phase) => {
      if (phase === 'authenticated') void load()
      else {
        library.reset()
        inventory.reset()
        review.reset()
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
    const clip = library.selectedClip.value
    // Phase 2 reviews exactly one selected clip.
    if (!session || !clip || review.active.value || inventory.loading.value) return
    libraryScroll = window.scrollY
    reviewTrigger = trigger
    void review.open(session, clip, prefs.value.format)
    void nextTick(() => window.scrollTo(0, 0))
  }
  async function back() {
    if (!review.back()) return
    await nextTick()
    window.scrollTo(0, libraryScroll)
    reviewTrigger?.focus({ preventScroll: true })
    reviewTrigger = undefined
  }
  if (location.pathname === '/auth/callback') void auth.callback()
  return {
    screen,
    login: auth.login,
    error: auth.error,
    connection: auth.connection,
    expiring: auth.expiring,
    connect: auth.connect,
    reset: auth.reset,
    cancelSignIn: auth.cancelSignIn,
    prefs,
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
    back,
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
