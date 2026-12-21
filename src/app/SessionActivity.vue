<script setup lang="ts">
import { computed, ref, watch, watchPostEffect } from 'vue'
import { CheckCircle2, CircleAlert, History, Info, TriangleAlert, X } from '@lucide/vue'
import { useApp } from './context'
import SideDrawer from '../ui/SideDrawer.vue'
const { messages, visible, dismiss, open, pause, resume, alreadyAnnounced } = useApp().activity
const latest = computed(() => messages.value[0])
// Connection loss, cancellation, access errors and expiry already have inline live regions.
const announcement = computed(() =>
  visible.value && latest.value && !alreadyAnnounced.value ? latest.value[1] : '',
)
const icons = { success: CheckCircle2, error: CircleAlert, info: Info, warning: TriangleAlert }
const notice = ref<HTMLElement>()
// Lift the notice only where it would cover a primary action on a small screen.
watchPostEffect((onCleanup) => {
  const el = notice.value
  if (!el) return
  function position() {
    if (!el) return
    let bottom = innerWidth <= 640 ? 10 : 24
    const box = el.getBoundingClientRect()
    const controls = document.querySelectorAll<HTMLElement>(
      '.guide-panel button, .guide-panel input, .basket .primary, main :focus-visible',
    )
    for (const control of Array.from(controls).reverse()) {
      const rect = control.getBoundingClientRect()
      if (
        rect.width &&
        rect.left < box.right &&
        rect.right > box.left &&
        rect.top < innerHeight - bottom &&
        rect.bottom > innerHeight - bottom - box.height
      ) {
        bottom = innerHeight - rect.top + 8
      }
    }
    el.style.setProperty(
      '--lift',
      Math.min(bottom, Math.max(0, innerHeight - box.height - 4)) + 'px',
    )
  }
  const observer = new ResizeObserver(position)
  observer.observe(el)
  const panel = document.querySelector('.guide-panel')
  if (panel) observer.observe(panel)
  window.addEventListener('scroll', position, true)
  window.addEventListener('resize', position)
  window.addEventListener('focusin', position)
  onCleanup(() => {
    observer.disconnect()
    window.removeEventListener('scroll', position, true)
    window.removeEventListener('resize', position)
    window.removeEventListener('focusin', position)
  })
})
function close() {
  if (
    notice.value?.contains(document.activeElement) &&
    document.activeElement?.matches(':focus-visible')
  )
    document.querySelector<HTMLElement>('header [aria-label="Session activity"]')?.focus()
  dismiss()
}
function onBlur() {
  queueMicrotask(schedule)
}
function schedule() {
  if (!open.value && !notice.value?.matches(':hover,:focus-within')) resume()
}
watch([open, latest], () => {
  if (open.value || notice.value?.matches(':hover,:focus-within')) pause()
  else resume()
})
</script>
<template>
  <span class="sr-only" role="status" aria-atomic="true">{{ announcement }}</span>
  <div
    v-if="visible && latest"
    ref="notice"
    class="session-notice"
    :class="latest[0]"
    @mouseenter="pause"
    @mouseleave="schedule"
    @focusin="pause"
    @focusout="onBlur"
  >
    <component :is="icons[latest[0]]" />
    <span :aria-hidden="!!announcement">{{ latest[1] }}</span>
    <button class="plain" aria-haspopup="dialog" @click="open = true"><History />Activity</button>
    <button class="plain" aria-label="Dismiss message" @click="close"><X /></button>
  </div>
  <SideDrawer v-if="open" title="Session activity" @close="open = false">
    <p>{{ messages.length ? 'Recent messages from this tab' : 'No activity yet in this tab.' }}</p>
    <ol>
      <li v-for="([tone, message], i) in messages" :key="i" class="activity-row" :class="tone">
        <component :is="icons[tone]" />{{ message }}
      </li>
    </ol>
  </SideDrawer>
</template>
<style scoped>
ol {
  padding: 0;
  list-style: none;
}
.activity-row,
.session-notice {
  display: flex;
  align-items: center;
  gap: 10px;
}
.activity-row {
  padding: 13px 0;
  border-bottom: 1px solid var(--border);
}
.session-notice {
  position: fixed;
  z-index: 15;
  max-width: min(440px, 92vw);
  border: 1px solid #44404e;
  padding: 12px 16px;
  background: #24222e;
  color: #f6f3ff;
  border-radius: 13px;
  box-shadow: 0 12px 40px #0007;
  font-size: 14px;
  bottom: max(var(--lift, 24px), env(safe-area-inset-bottom));
  left: min(24px, 4vw);
}
.session-notice span {
  flex: 1;
  overflow-wrap: anywhere;
}
.session-notice .plain {
  font-size: 13px;
  padding: 0 5px;
}
.session-notice > svg,
.activity-row svg {
  color: var(--level);
  flex: none;
}
.success {
  --level: var(--green);
}
.info {
  --level: var(--accent);
}
.warning {
  --level: var(--amber);
}
.error {
  --level: #ff91a9;
}
@media (max-width: 640px) {
  .session-notice {
    padding: 9px;
    gap: 6px;
    font-size: 13px;
    bottom: max(var(--lift, 10px), env(safe-area-inset-bottom));
  }
  .session-notice .plain {
    gap: 4px;
    padding: 0 3px;
  }
}
</style>
