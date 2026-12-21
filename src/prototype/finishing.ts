import { computed, onUnmounted, ref } from 'vue'
export const browserPath = navigator.userAgent.includes('Firefox/')
  ? 'Firefox → Settings → General → Files and Applications → Downloads'
  : navigator.userAgent.includes('Edg/')
    ? 'Edge → Settings → Downloads'
    : navigator.userAgent.includes('Chrome/')
      ? 'Chrome → Settings → Downloads'
      : 'Browser settings → Downloads'
export type Panel = '' | 'help' | 'cancel' | 'signout' | 'leave' | 'activity' | 'tab'
export type Tone = 'success' | 'info' | 'warning' | 'error'
export function finishing() {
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
  onUnmounted(() => clearTimeout(timer))
  return { dialog, messages, visible, notify, latest: computed(() => messages.value[0]) }
}
