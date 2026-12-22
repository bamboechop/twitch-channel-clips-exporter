<script setup lang="ts">
import { t } from '../i18n'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { X } from '@lucide/vue'
import { cycleFocus } from './dialogFocus'
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const modal = ref<HTMLDialogElement>()
const trigger = document.activeElement
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let closing = false
function slide(from: string, to: string, duration: number, easing: string) {
  return modal.value!.animate([{ transform: from }, { transform: to }], {
    duration,
    easing,
    fill: 'forwards',
  })
}
onMounted(() => {
  modal.value!.showModal()
  if (!motion.matches) slide('translateX(100%)', 'translateX(0)', 280, 'cubic-bezier(.16,1,.3,1)')
})
function close() {
  if (closing) return
  closing = true
  if (motion.matches) return emit('close')
  const el = modal.value!
  el.classList.add('closing')
  const exit = slide(
    getComputedStyle(el).transform,
    'translateX(100%)',
    200,
    'cubic-bezier(.4,0,1,1)',
  )
  const finish = () => {
    if (modal.value?.open) emit('close')
  }
  exit.finished.then(finish, finish)
}
onBeforeUnmount(() => {
  modal.value?.close()
  if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
})
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="drawer-heading"
    class="side-drawer"
    @keydown.tab="cycleFocus"
    @cancel.prevent="close"
    @keydown.esc.prevent="close"
    @click.self="close"
  >
    <div>
      <header>
        <h2 id="drawer-heading">{{ title }}</h2>
        <button class="plain" :aria-label="t('common.close')" @click="close"><X /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
<style>
html:has(.side-drawer[open]) {
  overflow: hidden;
  scrollbar-gutter: stable;
}
.side-drawer {
  color: inherit;
  background: var(--panel);
  border: 0;
  border-left: 1px solid #393742;
  box-shadow: 0 32px 90px #0008;
  width: min(100%, 430px);
  max-width: 100%;
  margin: 0 0 0 auto;
  height: 100dvh;
  max-height: 100dvh;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 78px 16px;
}
.side-drawer::backdrop {
  background: #04040bb8;
  backdrop-filter: blur(4px);
}
@media (prefers-reduced-motion: no-preference) {
  .side-drawer[open]::backdrop {
    animation: drawer-dim 240ms ease-out;
  }
  .side-drawer.closing::backdrop {
    animation: drawer-dim 200ms ease-in reverse forwards;
  }
}
@keyframes drawer-dim {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
.side-drawer > div {
  min-height: 100%;
  padding: 0 27px 27px;
  overflow-wrap: anywhere;
}
.side-drawer header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: sticky;
  top: 0;
  padding: 24px 0 19px;
  background: var(--panel);
  z-index: 1;
}
.side-drawer h2 {
  font-size: 22px;
  letter-spacing: -0.6px;
  line-height: 1.2;
}
.app .side-drawer h3 {
  margin: 24px 0 10px;
  font-size: 15px;
}
.side-drawer p {
  color: #c2bfce;
  line-height: 1.55;
}
.app .side-drawer p + p,
.app .topic-guide details p {
  margin-top: 10px;
}
.side-drawer a,
.topic-guide summary::marker {
  color: var(--accent);
}
.app .topic-guide .find:focus-within {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
.app .topic-guide .find input:focus-visible {
  outline: none;
}
.topic-guide .find {
  width: 100%;
}
.topic-guide details {
  padding: 15px 0;
  border-top: 1px solid var(--border);
}
.topic-guide summary {
  color: #e0dfe8;
  font-weight: 600;
  min-height: 24px;
}
.topic-guide p {
  font-size: 13px;
}
@media (max-width: 450px) {
  html:has(.side-drawer[open]) {
    scrollbar-gutter: auto !important;
  }
}
@media (max-width: 640px) {
  .side-drawer > div {
    padding: 0 18px 18px;
  }
  .side-drawer header {
    padding: 18px 0 15px;
  }
  .side-drawer h2 {
    font-size: 20px;
  }
}
</style>
