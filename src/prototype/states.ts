import { ref, watch, computed, onUnmounted } from 'vue'
import { steps } from './fixtures'

// Signed-out and signed-in UI simulations. A direct link holds the state for comparison.
export const variants = ['Inline', 'Illustrated', 'Steps']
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
    checks: ['Return from Twitch', 'Confirm channel access', 'Open clip library'],
    at: 1,
  },
  loading: {
    kind: 'Loading',
    area: 'Clip library',
    label: 'Loading clips',
    title: 'Finding your clips',
    body: 'Reading your channel’s clip history from Twitch.',
    detail: 'Channels with years of clips can take longer. The list will appear when it’s ready.',
    action: 'Cancel and sign out',
    target: 'welcome',
    next: 'library',
    checks: ['Connect to Twitch', 'Read clip history', 'Build your library'],
    at: 1,
  },
  preparing: {
    kind: 'Loading',
    area: 'Review export',
    label: 'Checking formats',
    title: 'Checking video formats',
    body: 'Finding the available landscape and portrait videos for your selection.',
    detail: 'You’ll see the final file count before any videos download.',
    action: 'Back to library',
    target: 'library',
    next: 'review',
    checks: ['Collect selected clips', 'Check available formats', 'Review downloads'],
    at: 1,
  },
  verifying: {
    kind: 'Loading',
    area: 'Verify downloads',
    label: 'Verifying files',
    title: 'Checking your folder',
    body: 'Comparing local videos with the files received from Twitch.',
    detail: 'This check runs on your device. No files are uploaded.',
    action: 'Stop checking',
    target: 'check',
    next: 'verified',
    checks: ['Select folder', 'Compare file contents', 'Report missing files'],
    at: 1,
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
    checks: ['Channel connected', 'Clip history checked', 'No clips found'],
    at: 2,
  },
  nomatch: {
    kind: 'Empty',
    area: 'Clip library',
    label: 'No matches',
    title: 'No clips match your filters',
    body: 'Try a different search or widen the date range.',
    detail: 'Clearing filters keeps your current selection.',
    action: 'Clear filters',
    target: 'library',
    checks: ['Library loaded', 'Filters applied', 'No matching clips'],
    at: 2,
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
    checks: ['Collect selected clips', 'Check available formats', 'No portrait files'],
    at: 2,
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
    checks: ['Open Twitch', 'Allow clip access', 'Open clip library'],
    at: 1,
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
    checks: ['Connect to Twitch', 'Renew channel access', 'Reload clip library'],
    at: 1,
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
    checks: ['Channel connected', 'Fetch clips from Twitch', 'Build your library'],
    at: 1,
  },
  partial: {
    kind: 'Error',
    area: 'Clip library',
    label: 'Partial library',
    title: 'Your clip library is incomplete',
    body: 'Twitch stopped responding after 8 clips. Retry to include older clips before selecting all.',
    detail: 'The eight clips already found will stay in your library.',
    action: 'Retry remaining clips',
    target: 'loading',
    checks: ['Channel connected', '8 clips loaded', 'Read older clips'],
    at: 2,
  },
  folder: {
    kind: 'Error',
    area: 'Review export',
    label: 'Folder blocked',
    title: 'Can’t save to this folder',
    body: 'Your browser blocked access. Choose an empty subfolder, such as Desktop › Clips.',
    detail: 'You can also use your browser’s download folder. Each video downloads separately.',
    action: 'Choose another folder',
    target: 'review',
    secondary: 'Use browser downloads',
    back: 'review',
    checks: ['Review video formats', 'Get folder access', 'Download videos'],
    at: 1,
  },
  interrupted: {
    kind: 'Error',
    area: 'Export results',
    label: 'Failed downloads',
    title: '3 videos failed to download',
    body: '32 of 35 files are verified. The connection dropped during the export.',
    detail: 'Retry only these three files. The 32 verified copies will stay untouched.',
    action: 'Retry 3 files',
    target: 'retry',
    secondary: 'View results',
    back: 'missing',
    checks: ['35 files requested', '32 files verified', '3 downloads failed'],
    at: 2,
  },
} as const
export type StateKey = keyof typeof states
export function isState(key: string): key is StateKey {
  return Object.hasOwn(states, key)
}
export function useStates(screen: { value: number }, navigate: (key: string) => void) {
  const params = new URLSearchParams(location.search)
  const initial = params.get('step') || ''
  const state = ref<StateKey | ''>(isState(initial) ? initial : '')
  const variant = ref(Math.max(0, ['A', 'B', 'C'].indexOf(params.get('variant') || 'A')))
  const current = computed(() => state.value || steps[screen.value] || 'welcome')
  const loading = computed(() => !!state.value && states[state.value].kind === 'Loading')
  let timer: number
  function jump(key: string, play = false) {
    clearTimeout(timer)
    state.value = isState(key) ? key : ''
    if (!state.value) return navigate(key)
    const s = states[state.value]
    if (play && 'next' in s) timer = window.setTimeout(() => jump(s.next, true), 1350)
  }
  function finish() {
    if (!state.value) return
    const s = states[state.value]
    if ('next' in s) jump(s.next)
  }
  onUnmounted(() => clearTimeout(timer))
  watch([variant, current], ([v, key]) => {
    const url = new URL(location.href)
    url.searchParams.set('variant', 'ABC'[v])
    url.searchParams.set('step', key)
    history.replaceState(null, '', url)
    window.scrollTo(0, 0)
  })
  return { state, variant, current, loading, jump, finish }
}
