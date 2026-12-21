<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { X, Square, LogOut, TriangleAlert, CheckCircle2, Info, CircleAlert } from '@lucide/vue'
import DemoHelp from './DemoHelp.vue'
import { qty, type Flow } from './exportDemo'
const { f, signedOut } = defineProps<{ f: Flow; signedOut: boolean }>()
const emit = defineEmits<{ exit: [key: string] }>()
const modal = ref<HTMLDialogElement>()
const topic = signedOut ? 0 : f.page === 0 ? 1 : f.page < 3 ? 2 : 3
const drawer = f.dialog === 'help' || f.dialog === 'activity'
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let closing = false
const inProgress = computed(() => f.page === 2 && !f.stopped)
const confirm = computed(() => {
  const left = qty(f.batch.length - f.done)
  if (f.dialog === 'cancel')
    return {
      title: 'Cancel this export?',
      icon: Square,
      body:
        'You can download the remaining ' +
        left +
        ' later in this tab. Files already ' +
        (f.folder ? 'saved' : 'sent to your browser') +
        ' will be skipped.',
      back: f.paused ? 'Stay paused' : 'Keep downloading',
      action: 'Cancel export',
    }
  if (f.dialog === 'signout')
    return {
      title: inProgress.value ? 'Stop and sign out?' : 'Sign out of this session?',
      icon: LogOut,
      body:
        (inProgress.value ? 'This will stop the export. ' : '') +
        'Your selection and progress will be cleared. Files already saved will stay on your device.',
      back: 'Stay signed in',
      action: inProgress.value ? 'Stop and sign out' : 'Sign out',
    }
  if (f.dialog === 'tab')
    return {
      title: 'Leave this tab?',
      icon: TriangleAlert,
      body: 'Closing or reloading this tab ends the session. Your selection and export progress will be lost. Files already saved will stay on your device.',
      back: 'Stay here',
      action: 'Leave demo',
    }
  return {
    title: 'Return to your library?',
    icon: TriangleAlert,
    body: 'You’ll keep your clip selection, but lose the list of unfinished files for this export.',
    back: 'Keep progress',
    action: 'Return to library',
  }
})
const heading = computed(() =>
  f.dialog === 'help'
    ? 'How it works'
    : f.dialog === 'activity'
      ? 'Session activity'
      : confirm.value.title,
)
function close() {
  const el = modal.value
  if (!el || closing) return
  closing = true
  function finish() {
    el?.close()
    f.dialog = ''
  }
  if (!drawer || motion.matches) return finish()
  el.classList.add('closing')
  const exit = el.animate(
    [{ transform: getComputedStyle(el).transform }, { transform: 'translateX(100%)' }],
    { duration: 200, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
  )
  exit.finished.then(finish, finish)
}
function accept() {
  const action = f.dialog
  close()
  if (action === 'cancel') {
    f.stopped = true
    f.notify('Export canceled. Your progress is still here.', 'warning')
  } else emit('exit', action === 'leave' ? 'library' : 'welcome')
}
onMounted(() => {
  const el = modal.value!
  el.showModal()
  if (drawer && !motion.matches) {
    el.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], {
      duration: 280,
      easing: 'cubic-bezier(.16,1,.3,1)',
    })
  }
})
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="modal-heading"
    class="demo-modal"
    :class="drawer ? 'help-drawer' : 'confirm-dialog'"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="modal-body">
      <header>
        <h2 id="modal-heading">{{ heading }}</h2>
        <button class="plain" aria-label="Close" @click="close"><X /></button>
      </header>
      <DemoHelp v-if="f.dialog === 'help'" :topic="topic" />
      <template v-else-if="f.dialog === 'activity'">
        <p>Recent messages from this tab</p>
        <p v-for="(msg, i) in f.messages" :key="i" class="activity-row" :class="msg.tone">
          <component
            :is="
              msg.tone === 'success'
                ? CheckCircle2
                : msg.tone === 'warning'
                  ? TriangleAlert
                  : msg.tone === 'error'
                    ? CircleAlert
                    : Info
            "
          />{{ msg.text }}
        </p>
      </template>
      <template v-else>
        <div class="choice-symbol"><component :is="confirm.icon" /></div>
        <p>{{ confirm.body }}</p>
        <div v-if="f.page === 2" class="stop-counts">
          <progress :max="f.batch.length" :value="f.done" />
          <span>{{ f.done }} {{ f.sent.toLowerCase() }}</span
          ><span>{{ f.batch.length - f.done }} remaining</span>
        </div>
        <p v-if="f.dialog === 'tab'" class="demo-only">
          Simulation only. Your browser controls the actual leave-page prompt.
        </p>
        <footer class="choice-actions">
          <button autofocus @click="close">{{ confirm.back }}</button
          ><button class="confirm-action" @click="accept">{{ confirm.action }}</button>
        </footer>
      </template>
    </div>
  </dialog>
</template>
