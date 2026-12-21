import { computed, onScopeDispose, readonly, ref, shallowRef } from 'vue'
import {
  authorization,
  consumeCallback,
  pendingKey,
  ServiceError,
  SessionError,
} from '../twitch/oauth'
import { TwitchSession } from '../twitch/session'

export function errorMessage(error: unknown) {
  return error instanceof ServiceError || error instanceof SessionError
    ? error.message
    : 'Check your connection and try again.'
}

export function useSession() {
  const phase = ref<'welcome' | 'connecting' | 'auth-error' | 'authenticated'>('welcome')
  const current = shallowRef<TwitchSession>()
  const login = ref('')
  const error = ref('')
  const connection = ref('')
  const expiring = ref(false)
  const client = import.meta.env.VITE_TWITCH_CLIENT_ID
  let redirect: AbortController | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined

  function clearRedirect() {
    try {
      sessionStorage.removeItem(pendingKey)
    } catch {
      /* Storage can be disabled. */
    }
  }
  // An abandoned sign-in is no longer needed on a fresh visit to the root.
  if (location.pathname !== '/auth/callback') clearRedirect()
  function reset() {
    redirect?.abort()
    redirect = undefined
    current.value?.close()
    current.value = undefined
    clearInterval(timer)
    clearTimeout(deadlineTimer)
    clearRedirect()
    phase.value = 'welcome'
    login.value = error.value = connection.value = ''
    expiring.value = false
  }
  function failed(errorValue: unknown) {
    reset()
    error.value = errorMessage(errorValue)
    phase.value = 'auth-error'
  }
  function ended(session: TwitchSession, cause: unknown) {
    if (current.value === session && session.signal.aborted)
      failed(session.signal.reason instanceof SessionError ? session.signal.reason : cause)
  }
  async function tick() {
    const session = current.value
    if (!session?.account) return
    try {
      expiring.value = session.deadline - Date.now() <= 5 * 60000
      await session.ready()
      if (current.value === session && navigator.onLine) connection.value = ''
    } catch (error) {
      if (current.value !== session) return
      if (session.signal.aborted) ended(session, error)
      else connection.value = errorMessage(error)
    }
  }
  function wake() {
    if (!document.hidden) void tick()
  }
  function offline() {
    if (phase.value === 'authenticated')
      connection.value = 'Connection lost. Reconnect to use Twitch.'
  }
  function leaving() {
    // A document in the back-forward cache retains JS memory, even with no persistent tokens.
    if (phase.value === 'authenticated' || current.value) reset()
  }
  function restore(event: PageTransitionEvent) {
    if (event.persisted && phase.value === 'connecting') reset()
  }
  window.addEventListener('pagehide', leaving)
  window.addEventListener('pageshow', restore)
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('focus', wake)
  window.addEventListener('online', wake)
  window.addEventListener('offline', offline)
  onScopeDispose(() => {
    reset()
    window.removeEventListener('pagehide', leaving)
    window.removeEventListener('pageshow', restore)
    document.removeEventListener('visibilitychange', wake)
    window.removeEventListener('focus', wake)
    window.removeEventListener('online', wake)
    window.removeEventListener('offline', offline)
  })
  async function connect() {
    if (phase.value === 'connecting') return
    phase.value = 'connecting'
    const attempt = new AbortController()
    redirect = attempt
    try {
      const url = await authorization(client, attempt.signal)
      attempt.signal.throwIfAborted()
      location.assign(url)
    } catch (error) {
      if (!attempt.signal.aborted) failed(error)
    }
  }
  function cancelSignIn() {
    if (redirect) window.stop()
    reset()
  }
  async function callback() {
    phase.value = 'connecting'
    const session = new TwitchSession(client)
    current.value = session
    try {
      await session.login(consumeCallback())
      session.guard()
      // Validation can finish after its export caller has paused or canceled.
      session.signal.addEventListener(
        'abort',
        () => {
          if (session.signal.reason instanceof SessionError)
            queueMicrotask(() => ended(session, session.signal.reason))
        },
        { once: true },
      )
      login.value = session.account!.login
      deadlineTimer = setTimeout(() => void tick(), Math.max(0, session.deadline - Date.now()))
      timer = setInterval(() => void tick(), 15000)
      phase.value = 'authenticated'
    } catch (error) {
      if (current.value === session) failed(error)
    }
  }
  return {
    phase: readonly(phase),
    current: computed(() => current.value),
    login: readonly(login),
    error: readonly(error),
    connection: readonly(connection),
    expiring: readonly(expiring),
    ended,
    reset,
    connect,
    callback,
    cancelSignIn,
  }
}
