import {
  computed,
  watch,
  inject,
  onScopeDispose,
  provide,
  ref,
  shallowRef,
  type InjectionKey,
} from 'vue'
import {
  authorization,
  consumeCallback,
  pendingKey,
  ServiceError,
  SessionError,
} from '../twitch/oauth'
import { TwitchSession } from '../twitch/session'
import { firstClip, type Clip } from '../library/clips'
import { ExportReview } from '../export/review'
import { verify, type Receipt, type Orientation } from '../files/download'
import { preferences, savePreferences, type Format } from './preferences'
type Screen = 'welcome' | 'connecting' | 'auth-error' | 'library' | 'review'
function createAppState() {
  const screen = ref<Screen>('welcome'),
    login = ref(''),
    error = ref(''),
    busy = ref(false)
  const clip = shallowRef<Clip | null>(null),
    selected = ref(false),
    prefs = ref(preferences())
  const available = ref<Orientation[]>(),
    orientation = ref<Orientation>(),
    receipt = shallowRef<Receipt>(),
    verification = ref(''),
    expiring = ref(false)
  const client = import.meta.env.VITE_TWITCH_CLIENT_ID
  const unverifiedReceipt = computed(() => !!receipt.value && verification.value !== 'Verified')
  let redirect: AbortController | undefined
  let session: TwitchSession | undefined,
    review: ExportReview | undefined,
    timer: ReturnType<typeof setInterval> | undefined,
    deadlineTimer: ReturnType<typeof setTimeout> | undefined
  function reset() {
    redirect?.abort()
    redirect = undefined
    session?.close()
    session = undefined
    review = undefined
    clearInterval(timer)
    clearTimeout(deadlineTimer)
    try {
      sessionStorage.removeItem(pendingKey)
    } catch {
      /* Storage can be disabled. */
    }
    screen.value = 'welcome'
    login.value = ''
    error.value = ''
    busy.value = false
    clip.value = null
    selected.value = false
    available.value = undefined
    orientation.value = undefined
    receipt.value = undefined
    verification.value = ''
    expiring.value = false
  }
  function report(e: unknown) {
    error.value =
      e instanceof ServiceError || e instanceof SessionError
        ? e.message
        : 'Check your connection and try again.'
  }
  async function run(task: (s: TwitchSession) => Promise<void>) {
    const s = session
    if (!s || busy.value) return
    busy.value = true
    error.value = ''
    try {
      await task(s)
    } catch (e) {
      if (s !== session) return
      if (e instanceof SessionError || s.signal.aborted) {
        reset()
        screen.value = 'auth-error'
      }
      report(e)
    } finally {
      if (s === session) busy.value = false
    }
  }
  async function fetchClip(s: TwitchSession) {
    const result = await firstClip(s)
    s.guard()
    clip.value = result
  }
  async function tick() {
    const s = session
    if (!s?.account) return
    try {
      expiring.value = s.deadline - Date.now() <= 5 * 60000
      await s.ready()
    } catch (e) {
      if (s !== session) return
      if (s.signal.aborted) {
        reset()
        screen.value = 'auth-error'
      }
      report(e)
    }
  }
  function warnBeforeUnload(e: BeforeUnloadEvent) {
    e.preventDefault()
    e.returnValue = ''
  }
  watch(
    () => screen.value === 'review' && (busy.value || unverifiedReceipt.value),
    (atRisk) => {
      if (atRisk) window.addEventListener('beforeunload', warnBeforeUnload)
      else window.removeEventListener('beforeunload', warnBeforeUnload)
    },
  )
  function wake() {
    if (!document.hidden) void tick()
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('focus', wake)
  onScopeDispose(() => {
    reset()
    window.removeEventListener('beforeunload', warnBeforeUnload)
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('focus', wake)
  })
  async function connect() {
    if (screen.value === 'connecting') return
    screen.value = 'connecting'
    const attempt = new AbortController()
    redirect = attempt
    try {
      const url = await authorization(client, attempt.signal)
      attempt.signal.throwIfAborted()
      location.assign(url)
    } catch (e) {
      if (attempt.signal.aborted) return
      reset()
      screen.value = 'auth-error'
      report(e)
    }
  }
  function cancelSignIn() {
    if (redirect) window.stop()
    reset()
  }
  async function callback() {
    screen.value = 'connecting'
    const s = new TwitchSession(client)
    session = s
    try {
      await s.login(consumeCallback())
      s.guard()
      login.value = s.account!.login
      screen.value = 'library'
      deadlineTimer = setTimeout(() => void tick(), Math.max(0, s.deadline - Date.now()))
      timer = setInterval(() => void tick(), 15000)
      await run(fetchClip)
    } catch (e) {
      if (session === s) {
        reset()
        screen.value = 'auth-error'
        report(e)
      }
    }
  }
  function changeFormat(value: Format) {
    prefs.value.format = value
    savePreferences(prefs.value)
  }
  function back() {
    if (busy.value) return
    if (
      unverifiedReceipt.value &&
      !window.confirm('Return to the library and discard this unverified download receipt?')
    )
      return
    review = undefined
    receipt.value = undefined
    verification.value = ''
    available.value = undefined
    orientation.value = undefined
    error.value = ''
    screen.value = 'library'
  }
  function check() {
    if (!selected.value || !clip.value) return
    const chosen = clip.value
    screen.value = 'review'
    available.value = undefined
    orientation.value = undefined
    return run(async (s) => {
      review = new ExportReview(s, chosen)
      const formats = await review.check()
      s.guard()
      available.value = formats
      orientation.value = formats.find(
        (f) => prefs.value.format === 'both' || prefs.value.format === f,
      )
    })
  }
  function send() {
    const format = orientation.value
    const current = review
    if (!current || !format || !available.value?.includes(format) || receipt.value) return
    return run(async (s) => {
      try {
        const result = await current.send(format)
        s.guard()
        receipt.value = result
      } finally {
        if (review === current && !s.signal.aborted) {
          available.value = current.formats
          if (!available.value?.includes(format)) orientation.value = undefined
        }
      }
    })
  }
  function checkFile(file: File) {
    if (!receipt.value) return
    return run(async (s) => {
      verification.value = ''
      await s.ready()
      const match = await verify(file, receipt.value!)
      s.guard()
      verification.value = match ? 'Verified' : 'File does not match. Choose the downloaded MP4.'
    })
  }
  if (location.pathname === '/auth/callback') void callback()
  return {
    screen,
    login,
    error,
    busy,
    clip,
    selected,
    prefs,
    available,
    orientation,
    receipt,
    verification,
    expiring,
    connect,
    cancelSignIn,
    reset,
    changeFormat,
    back,
    check,
    send,
    checkFile,
    reload: () => run(fetchClip),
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
