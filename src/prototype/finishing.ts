import { computed, onUnmounted, ref, watch } from 'vue'
export const browserPath = navigator.userAgent.includes('Firefox/')
  ? 'Firefox → Settings → General → Files and Applications → Downloads'
  : navigator.userAgent.includes('Edg/')
    ? 'Edge → Settings → Downloads'
    : navigator.userAgent.includes('Chrome/')
      ? 'Chrome → Settings → Downloads'
      : 'Browser settings → Downloads'
export const approaches = ['Quick', 'Guided', 'Context'] as const
export type Panel =
  | ''
  | 'help'
  | 'cancel'
  | 'signout'
  | 'leave'
  | 'destination'
  | 'activity'
  | 'tab'
export type Tone = 'success' | 'info' | 'warning' | 'error'
export function finishing() {
  const variant = ref(
    Math.max(0, 'ABC'.indexOf(new URLSearchParams(location.search).get('variant') ?? 'A')),
  )
  const dialog = ref<Panel>('')
  const messages = ref<{ text: string; tone: Tone }[]>([])
  const visible = ref(false)
  let timer: number
  function notify(text: string, tone: Tone = 'info') {
    messages.value = [{ text, tone }, ...messages.value].slice(0, 8)
    visible.value = true
    clearTimeout(timer)
    timer = window.setTimeout(() => (visible.value = false), 5500)
  }
  watch(variant, (i) => {
    if (i !== 2 && (dialog.value === 'destination' || dialog.value === 'activity')) dialog.value = ''
    const url = new URL(location.href)
    url.searchParams.set('variant', 'ABC'[i])
    history.replaceState(null, '', url)
  })
  onUnmounted(() => clearTimeout(timer))
  return { variant, dialog, messages, visible, notify, latest: computed(() => messages.value[0]) }
}
