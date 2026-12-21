import { ref, watch, computed, onUnmounted } from 'vue'
import { steps } from './fixtures'

// Signed-out and signed-in UI simulations. A direct link holds the state for comparison.
export const states = {
  connecting: {
    kind: 'Loading',
    area: 'Sign in',
    label: 'Signing in',
    title: 'Connecting to Twitch',
    body: 'Checking your account and clip permissions.',
    detail: 'Keep this tab open while Twitch confirms your sign-in.',
    action: 'Cancel',
    target: 'welcome',
    next: 'loading',
  },
  loading: {
    kind: 'Loading',
    label: 'Loading clips',
    next: 'library',
    page: 'library',
  },
  preparing: {
    kind: 'Loading',
    label: 'Checking formats',
    next: 'review',
    page: 'review',
  },
  verifying: {
    kind: 'Loading',
    label: 'Verifying files',
    next: 'verified',
    page: 'check',
  },
  empty: {
    kind: 'Empty',
    area: 'Clip library',
    label: 'No channel clips',
    title: 'No clips on this channel yet',
    body: 'Clips made on your channel by you or your viewers will appear here.',
    detail: 'Clips you made on other channels stay in those channels’ libraries.',
    action: 'Refresh library',
    target: 'loading',
    secondary: 'Switch account',
    back: 'welcome',
  },
  nomatch: {
    page: 'library',
    kind: 'Empty',
    area: 'Clip library',
    label: 'No matches',
    title: 'No clips match your filters',
    body: 'Try a different search or widen the date range.',
    detail: 'Clearing filters keeps your current selection.',
    action: 'Clear filters',
    target: 'library',
  },
  portrait: {
    kind: 'Empty',
    area: 'Review export',
    label: 'No portraits',
    title: 'No portrait versions',
    body: 'The selected clips are only available in landscape.',
    detail: 'You can review the landscape videos or pick different clips. Nothing has downloaded.',
    action: 'Review landscape',
    target: 'review',
    secondary: 'Change selection',
    back: 'library',
  },
  declined: {
    kind: 'Error',
    area: 'Sign in',
    label: 'Access declined',
    title: 'Sign-in canceled',
    body: 'Twitch didn’t grant access to your clips. Your channel is unchanged.',
    detail:
      'Twitch groups downloads and clip creation under one permission. This tool only reads clips and requests your downloads.',
    action: 'Sign in with Twitch',
    target: 'connecting',
    secondary: 'Back to start',
    back: 'welcome',
  },
  expired: {
    kind: 'Error',
    area: 'Sign in',
    label: 'Session expired',
    title: 'Your session expired',
    body: 'Sign in again to reload your clip library.',
    detail:
      'Files already saved on your device are safe. You’ll need to select any remaining clips again.',
    action: 'Sign in again',
    target: 'connecting',
    secondary: 'Back to start',
    back: 'welcome',
  },
  offline: {
    kind: 'Error',
    area: 'Clip library',
    label: 'Connection lost',
    title: 'Couldn’t load your clips',
    body: 'The connection to Twitch was interrupted. Check your internet connection and try again.',
    detail: 'Your channel is still connected. You don’t need to sign in again.',
    action: 'Try again',
    target: 'loading',
    secondary: 'Sign out',
    back: 'welcome',
  },
  partial: {
    kind: 'Error',
    label: 'Partial library',
    page: 'library',
  },
  folder: {
    kind: 'Error',
    label: 'Folder blocked',
    page: 'review',
  },
  interrupted: {
    kind: 'Error',
    label: 'Failed downloads',
    page: 'missing',
  },
} as const
export type StateKey = keyof typeof states
export type IllustratedKey = {
  [K in StateKey]: (typeof states)[K] extends { title: string } ? K : never
}[StateKey]
export function isState(key: string): key is StateKey {
  return Object.hasOwn(states, key)
}
export function useStates(screen: { value: number }, navigate: (key: string) => void) {
  const params = new URLSearchParams(location.search)
  const initial = params.get('step') || ''
  const state = ref<StateKey | ''>(isState(initial) ? initial : '')
  const illustrated = computed(() => {
    const key = state.value
    if (key && !('page' in states[key])) return key as IllustratedKey
  })
  const current = computed(() => state.value || steps[screen.value] || 'welcome')
  const loading = computed(() => !!state.value && states[state.value].kind === 'Loading')
  let timer: number
  function jump(key: string, play = false) {
    clearTimeout(timer)
    state.value = isState(key) ? key : ''
    if (!state.value) return navigate(key)
    const s = states[state.value]
    if ('page' in s) navigate(s.page)
    if (play && 'next' in s) timer = window.setTimeout(() => jump(s.next, true), 1350)
  }
  function finish() {
    if (!state.value) return
    const s = states[state.value]
    if ('next' in s) jump(s.next)
  }
  onUnmounted(() => clearTimeout(timer))
  watch(current, (key, previous) => {
    const url = new URL(location.href)
    url.searchParams.set('step', key)
    history.replaceState(null, '', url)
    if (isState(previous)) {
      const last = states[previous]
      if ('page' in last && (last.page === key || ('next' in last && last.next === key))) return
    }
    window.scrollTo(0, 0)
  })
  return { state, illustrated, current, loading, jump, finish }
}
