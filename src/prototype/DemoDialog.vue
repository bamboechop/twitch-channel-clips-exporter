<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  X,
  FolderOpen,
  Globe,
  Square,
  LogOut,
  TriangleAlert,
  ListChecks,
  CheckCircle2,
  Info,
  CircleAlert,
} from '@lucide/vue'
import DemoHelp from './DemoHelp.vue'
import VariantControl from './VariantControl.vue'
import { browserPath } from './finishing'
import { qty, type Flow } from './exportDemo'
const { f, signedOut } = defineProps<{ f: Flow; signedOut: boolean }>()
const emit = defineEmits<{ exit: [key: string] }>()
const modal = ref<HTMLDialogElement>()
const topic = signedOut ? 0 : f.page === 0 ? 1 : f.page < 3 ? 2 : 3
const folder = ref(f.folder)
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
    : f.dialog === 'destination'
      ? 'Download destination'
      : f.dialog === 'activity'
        ? 'Session activity'
        : confirm.value.title,
)
function close() {
  modal.value?.close()
  f.dialog = ''
}
function accept() {
  const action = f.dialog
  close()
  if (action === 'cancel') {
    f.stopped = true
    f.notify('Export canceled. Your progress is still here.', 'warning')
  } else emit('exit', action === 'leave' ? 'library' : 'welcome')
}
function save() {
  f.folder = folder.value
  close()
  f.notify(f.folder ? 'Clips selected for this export.' : 'Using browser downloads.', 'success')
}
onMounted(() => modal.value?.showModal())
</script>
<template>
  <dialog
    ref="modal"
    aria-labelledby="modal-heading"
    class="demo-modal"
    :class="'modal-' + f.variant"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="modal-body">
      <header>
        <h2 id="modal-heading">{{ heading }}</h2>
        <button class="plain" aria-label="Close" @click="close"><X /></button>
      </header>
      <DemoHelp v-if="f.dialog === 'help'" :f="f" :topic="topic" @close="close" />
      <template v-else-if="f.dialog === 'destination'">
        <div class="save-methods">
          <button :aria-pressed="!folder" @click="folder = false">
            <Globe /><span
              >Browser downloads<small>Uses your browser’s current settings</small></span
            ><CheckCircle2 v-if="!folder" />
          </button>
          <button v-if="f.supportsFolder" :aria-pressed="folder" @click="folder = true">
            <FolderOpen /><span
              >Choose folder<small>{{
                folder ? 'Clips · Sample folder' : 'Grant access for this export'
              }}</small></span
            ><CheckCircle2 v-if="folder" />
          </button>
        </div>
        <h3>{{ folder ? 'Use a dedicated subfolder' : 'Set a temporary folder' }}</h3>
        <p v-if="folder">
          Choose a subfolder such as Desktop › Clips. Existing files will be kept. Some system
          folders are protected.
        </p>
        <template v-else
          ><p>{{ browserPath }}</p>
          <p>
            Remember the current folder. Choose an empty subfolder, disable individual file prompts
            and restore your settings after downloading.
          </p></template
        >
        <div class="sample-file">
          <small>Example of {{ qty(f.total) }}</small>
          <p>
            {{ f.files[0]?.clip.date }} · {{ f.files[0]?.clip.title }} ·
            {{ f.files[0]?.format }}.mp4
          </p>
        </div>
        <button class="primary" @click="save">
          Use {{ folder ? 'Clips' : 'browser downloads' }}
        </button>
      </template>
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
        <div v-if="f.variant === 1" class="choice-symbol"><component :is="confirm.icon" /></div>
        <p>{{ confirm.body }}</p>
        <div v-if="f.page === 2 && f.variant !== 0" class="stop-counts">
          <progress :max="f.batch.length" :value="f.done" />
          <span>{{ f.done }} {{ f.sent.toLowerCase() }}</span
          ><span>{{ f.batch.length - f.done }} remaining</span>
        </div>
        <div v-if="f.page === 2 && f.variant === 2" class="next-files">
          <h3><ListChecks />Next in the queue</h3>
          <p v-for="file in f.batch.slice(f.done, f.done + 3)" :key="file.key">
            {{ file.clip.title }} · {{ file.format }}
          </p>
        </div>
        <p v-if="f.dialog === 'tab'" class="demo-only">
          Simulation only. Your browser controls the actual leave-page prompt.
        </p>
        <footer class="choice-actions">
          <button autofocus @click="close">{{ confirm.back }}</button
          ><button class="confirm-action" @click="accept">{{ confirm.action }}</button>
        </footer>
      </template>
      <div class="compare-in-modal">
        <span>Prototype</span><VariantControl v-model="f.variant" />
      </div>
    </div>
  </dialog>
</template>
