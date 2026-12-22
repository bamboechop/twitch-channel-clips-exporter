<script setup lang="ts">
import { t } from '../i18n'
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { cycleFocus } from './dialogFocus'
import { X } from '@lucide/vue'
defineProps<{
  title: string
  description: string
  stay: string
  action: string
  disabled?: boolean
}>()
defineEmits<{ dismiss: []; confirm: [] }>()
const dialog = ref<HTMLDialogElement>()
const trigger = document.activeElement
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => {
  dialog.value?.close()
  if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
})
</script>
<template>
  <dialog
    @keydown.tab="cycleFocus"
    class="confirm-dialog"
    ref="dialog"
    aria-labelledby="confirm-title"
    aria-describedby="confirm-description"
    @cancel.prevent="$emit('dismiss')"
    @click.self="$emit('dismiss')"
  >
    <div class="modal-body">
      <div class="choice-symbol"><slot name="icon" /></div>
      <h2 id="confirm-title">{{ title }}</h2>
      <button class="plain close" :aria-label="t('common.close')" @click="$emit('dismiss')">
        <X />
      </button>
      <p id="confirm-description">{{ description }}</p>
      <slot />
      <footer>
        <button autofocus @click="$emit('dismiss')">{{ stay }}</button>
        <button class="confirm-action" :disabled="disabled" @click="$emit('confirm')">
          {{ action }}
        </button>
      </footer>
    </div>
  </dialog>
</template>
<style scoped>
:global(html:has(.confirm-dialog[open])) {
  overflow: hidden;
  scrollbar-gutter: stable;
}
.confirm-dialog {
  color: inherit;
  padding: 0;
  width: min(94vw, 490px);
  background: #19191f;
  border: 1px solid #393742;
  border-radius: 18px;
  box-shadow: 0 32px 90px #0008;
  max-height: 92dvh;
  overflow: auto;
}
.confirm-dialog::backdrop {
  background: #04040bb8;
  backdrop-filter: blur(4px);
}
.modal-body {
  display: flex;
  flex-direction: column;
  gap: 19px;
  padding: 25px;
  text-align: center;
}
.close {
  position: absolute;
  right: 18px;
  top: 18px;
  width: 30px;
}
h2 {
  font-size: 22px;
  letter-spacing: -0.6px;
  line-height: 1.2;
}
p {
  color: #bcbac9;
  line-height: 1.55;
}
footer {
  display: flex;
  gap: 10px;
}
footer button {
  flex: 1;
  white-space: normal;
}
.confirm-dialog .confirm-action {
  background: #4b232e;
  color: #ffbdc8;
  border-color: #8c4256;
}
.confirm-dialog .confirm-action:hover {
  background: #642b3a;
}
.choice-symbol {
  display: grid;
  place-items: center;
  margin: auto;
  border-radius: 50%;
  width: 58px;
  height: 58px;
  color: var(--amber);
  background: #483421;
}
.choice-symbol :deep(svg) {
  width: 24px;
  height: 24px;
}
@media (max-width: 640px) {
  .modal-body {
    padding: 18px;
    gap: 15px;
  }
  footer {
    flex-direction: column;
  }
  h2 {
    font-size: 20px;
  }
}
</style>
