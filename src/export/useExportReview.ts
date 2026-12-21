import { computed, onScopeDispose, readonly, ref, shallowRef, watch } from 'vue'
import { verify, type Orientation, type Receipt } from '../files/download'
import type { TwitchSession } from '../twitch/session'
import type { Clip } from '../library/clips'
import type { Format } from '../app/preferences'
import { errorMessage } from '../app/useSession'
import { ExportReview } from './review'

export function useExportReview(onSessionEnd: (session: TwitchSession, error: unknown) => void) {
  const request = shallowRef<{ clip: Clip; format: Format; session: TwitchSession }>()
  const busy = ref(false)
  const error = ref('')
  const available = ref<Orientation[]>()
  const orientation = ref<Orientation>()
  const receipt = shallowRef<Receipt>()
  const verification = ref('')
  const unverified = computed(() => !!receipt.value && verification.value !== 'Verified')
  let review: ExportReview | undefined

  function reset() {
    request.value = review = undefined
    available.value = orientation.value = receipt.value = undefined
    verification.value = error.value = ''
    busy.value = false
  }
  async function run(task: (session: TwitchSession) => Promise<void>) {
    const current = request.value
    if (!current || busy.value) return
    busy.value = true
    error.value = ''
    try {
      await task(current.session)
    } catch (cause) {
      if (current !== request.value) return
      if (current.session.signal.aborted) onSessionEnd(current.session, cause)
      else error.value = errorMessage(cause)
    } finally {
      if (current === request.value) busy.value = false
    }
  }
  function check() {
    const current = request.value
    if (!current || receipt.value) return
    return run(async (session) => {
      available.value = orientation.value = undefined
      review = new ExportReview(session, current.clip)
      const formats = await review.check()
      session.guard()
      available.value = formats
      orientation.value = formats.find((f) => current.format === 'both' || current.format === f)
    })
  }
  function open(session: TwitchSession, clip: Clip, format: Format) {
    request.value = { session, clip, format }
    return check()
  }
  function back() {
    if (
      busy.value ||
      (unverified.value &&
        !window.confirm('Return to the library and discard this unverified download receipt?'))
    )
      return false
    reset()
    return true
  }
  function send() {
    const format = orientation.value
    const current = review
    if (!current || !format || !available.value?.includes(format) || receipt.value) return
    return run(async (session) => {
      try {
        const result = await current.send(format)
        session.guard()
        receipt.value = result
      } finally {
        if (review === current && !session.signal.aborted) {
          available.value = current.formats
          if (!available.value?.includes(format)) orientation.value = undefined
        }
      }
    })
  }
  function checkFile(file: File) {
    const saved = receipt.value
    if (!saved) return
    return run(async (session) => {
      verification.value = ''
      await session.ready()
      const match = await verify(file, saved)
      session.guard()
      verification.value = match ? 'Verified' : 'File does not match. Choose the downloaded MP4.'
    })
  }
  function warnBeforeUnload(e: BeforeUnloadEvent) {
    e.preventDefault()
    e.returnValue = ''
  }
  watch(
    () => !!request.value && (busy.value || unverified.value),
    (atRisk) => {
      if (atRisk) window.addEventListener('beforeunload', warnBeforeUnload)
      else window.removeEventListener('beforeunload', warnBeforeUnload)
    },
  )
  onScopeDispose(() => window.removeEventListener('beforeunload', warnBeforeUnload))
  return {
    active: computed(() => !!request.value),
    clip: computed(() => request.value?.clip),
    format: computed(() => request.value?.format),
    busy: readonly(busy),
    error: readonly(error),
    available: readonly(available),
    orientation: readonly(orientation),
    receipt: readonly(receipt),
    verification: readonly(verification),
    choose(format: Orientation) {
      if (!busy.value && available.value?.includes(format)) orientation.value = format
    },
    open,
    reset,
    back,
    check,
    send,
    checkFile,
  }
}
