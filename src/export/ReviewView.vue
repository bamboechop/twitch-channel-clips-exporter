<script setup lang="ts">
import { computed, ref, onMounted, watch, nextTick } from 'vue'
import {
  CircleStop,
  FolderLock,
  WifiOff,
  ArrowLeft,
  Check,
  CheckCircle2,
  Download,
  LoaderCircle,
  Monitor,
  Smartphone,
  TriangleAlert,
  FolderCheck,
} from '@lucide/vue'
import { useApp } from '../app/context'
import { clipTitle } from '../library/clips'
import ClipThumbnail from '../library/ClipThumbnail.vue'
import RecoveryActions from './RecoveryActions.vue'
import TransferActions from './TransferActions.vue'
import ThumbnailFan from './ThumbnailFan.vue'
import ExportDetails from './ExportDetails.vue'
import Destination from './ExportDestination.vue'
import './export.css'
const { review, back } = useApp()
const {
  view: v,
  metrics,
  busy,
  error,
  check,
  send,
  checkFile,
  finishVerification,
  folderName,
  denied,
} = review
const checking = computed(() => v.value.phase === 'checking')
const downloading = computed(() => v.value.interrupted)
const verifying = computed(() => v.value.phase === 'verify')
const partial = computed(
  () =>
    !!(
      v.value.saved > v.value.verified ||
      v.value.failed ||
      v.value.mismatched ||
      v.value.unresolved ||
      v.value.blocked ||
      v.value.issue ||
      v.value.ready
    ),
)
const verified = computed(
  () => v.value.phase === 'results' && !!v.value.verified && !v.value.unverified && !partial.value,
)
const step = computed(() => (!v.value?.started ? 1 : downloading.value ? 2 : 3))
function complete(index: number) {
  const result = v.value
  if (index === 0) return result.started && !result.unresolved && !checking.value
  if (index === 1)
    return step.value === 3 && !(result.failed || result.ready || result.blocked || result.lost)
  return verified.value
}
const percent = computed(() =>
  Math.min(99, Math.floor((100 * (v.value.done + (metrics.value.fraction || 0))) / v.value.total)),
)
const title = computed(() => {
  if (!v.value.started) return 'Review export'
  if (checking.value) return 'Checking formats'
  const state = v.value
  if (state.phase === 'pausing') return 'Pausing export'
  if (state.phase === 'paused') return 'Export paused'
  if (state.phase === 'canceling') return 'Canceling export'
  if (state.phase === 'canceled') return 'Export canceled'
  if (state.phase === 'offline') return 'Connection lost'
  if (state.phase === 'blocked')
    return state.blocked ? 'Can’t save to this folder' : 'Folder access restored'
  if (downloading.value && state.kind === 'retry') return 'Retrying files'
  if (downloading.value && state.kind === 'remaining') return 'Downloading remaining files'
  if (downloading.value && v.value.additionalBatch)
    return v.value.total === 1 ? 'Downloading another file' : 'Downloading additional files'
  if (downloading.value) return 'Downloading files'
  if (verifying.value) return 'Checking your folder'
  if (state.missing) return qty(state.missing) + ' missing'
  if (partial.value) return 'Export incomplete'
  if (verified.value) return v.value.verified === 1 ? 'File verified' : 'Files verified'
  return v.value.sent ? 'Sent to browser' : 'Files saved'
})
const heading = ref<HTMLElement>()
onMounted(() => heading.value?.focus({ preventScroll: true }))
watch(step, async () => {
  await nextTick()
  heading.value?.focus()
})
function qty(n: number, unit = 'file') {
  return n + ' ' + unit + (n === 1 ? '' : 's')
}
function size(bytes: number) {
  return bytes >= 1e6 ? (bytes / 1e6).toFixed(1) + ' MB' : (bytes / 1e3).toFixed(1) + ' KB'
}
function picked(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void checkFile(file)
}
</script>
<template>
  <main
    class="export-view"
    :class="{
      issue:
        (v.started && partial && !busy && v.phase !== 'paused') ||
        ['offline', 'canceled', 'blocked'].includes(v.phase),
      success: verified && !busy,
    }"
  >
    <div class="guide-view">
      <div class="guide-panel">
        <ol class="guide-steps">
          <li
            v-for="(label, i) of ['Review', 'Download', 'Verify']"
            :key="label"
            :aria-current="i + 1 === step ? 'step' : undefined"
            :class="{
              reached: i < step,
              complete: complete(i),
            }"
          >
            <span
              ><Check v-if="complete(i)" /><template v-else>{{ i + 1 }}</template></span
            >{{ label }}
          </li>
        </ol>
        <section class="guide-card">
          <ThumbnailFan v-if="!v.started" :selection="v.clips" />
          <div v-else-if="['canceled', 'offline', 'blocked'].includes(v.phase)" class="guide-icon">
            <CircleStop v-if="v.phase === 'canceled'" /><WifiOff
              v-else-if="v.phase === 'offline'"
            /><FolderLock v-else />
          </div>
          <div
            v-else-if="downloading"
            class="progress-ring"
            role="progressbar"
            :aria-label="v.additionalBatch ? 'Current batch' : 'Download progress'"
            :aria-valuenow="percent"
            :style="{ '--percent': percent + '%' }"
          >
            <strong>{{ percent }}%<small v-if="v.additionalBatch">This batch</small></strong>
          </div>
          <div v-else class="guide-icon">
            <LoaderCircle v-if="verifying || checking" class="spin" /><TriangleAlert
              v-else-if="partial"
            /><CheckCircle2 v-else-if="verified" /><FolderCheck v-else />
          </div>
          <h1 tabindex="-1" ref="heading">{{ title }}</h1>
          <p class="guide-summary" aria-live="polite">
            <template v-if="checking"
              >Checking video formats… {{ v.checked }} of {{ v.clips.length }}</template
            >
            <template v-else-if="v.phase === 'canceled' || v.phase === 'blocked'"
              >{{ v.sent + v.saved }} of {{ qty(v.overall) }}
              {{ folderName ? 'saved' : 'sent to browser' }}</template
            >
            <template v-else-if="downloading"
              >{{ v.done }} of {{ qty(v.total) }} processed{{
                v.additionalBatch ? ' in this batch' : ''
              }}</template
            >
            <template v-else-if="verifying">{{
              v.verifyingCount
                ? v.checkedFiles + ' of ' + qty(v.verifyingCount) + ' checked in this pass'
                : 'Reading folder…'
            }}</template>
            <template v-else-if="!v.started"
              >{{ qty(v.ready) }} from {{ qty(v.clips.length, 'clip') }}</template
            >
            <template v-else-if="v.missing"
              >{{ v.verified }} of {{ qty(v.overall) }} verified</template
            >
            <template v-else
              >{{ v.sent + v.saved }} of {{ qty(v.overall) }}
              {{ folderName ? 'saved' : 'sent to browser' }}</template
            >
          </p>
          <template v-if="downloading">
            <div v-if="v.current" class="guide-current">
              <p v-if="v.phase === 'canceled'" class="next-clip">Continue from</p>
              <ClipThumbnail :clip="v.current.clip" /><strong>{{
                clipTitle(v.current.clip)
              }}</strong>
              <p>{{ v.current.format }} {{ v.retrying ? '· Retrying transfer…' : v.waitingFor }}</p>
            </div>
            <p
              v-if="!v.additionalBatch && !['canceled', 'blocked'].includes(v.phase)"
              class="guide-note"
            >
              {{ v.sent + v.saved }} {{ folderName ? 'saved' : 'sent to browser' }} ·
              {{ v.failed }} failed
            </p>
            <div v-if="v.phase === 'download'" class="transfer-metrics">
              <p v-if="metrics.speed">{{ size(metrics.speed) }}/s</p>
              <p v-if="metrics.total && metrics.seconds">
                Estimated {{ size(metrics.total) }}
                {{ v.additionalBatch ? 'this batch' : 'total' }} · about
                {{ Math.ceil(metrics.seconds) }} s of transfer left
              </p>
            </div>
          </template>
          <div
            v-if="
              (downloading && v.additionalBatch && !['canceled', 'blocked'].includes(v.phase)) ||
              verifying
            "
            class="guide-note"
          >
            <strong>Overall</strong>
            <p>
              {{ v.sent + v.saved }} of {{ qty(v.scheduled) }}
              {{ folderName ? 'saved' : 'sent to browser' }}
            </p>
            <p>{{ v.verified }} verified · {{ qty(v.failed, 'transfer') }} failed</p>
            <p v-if="v.mismatched">{{ qty(v.mismatched, 'verification issue') }}</p>
            <p v-if="v.unavailableScheduled">{{ qty(v.unavailableScheduled) }} now unavailable</p>
            <p v-if="v.unresolved">{{ qty(v.unresolved, 'clip') }} still unresolved</p>
          </div>
          <TransferActions v-if="downloading" />
          <template v-else-if="verifying">
            <p class="guide-note">
              Comparing each video with its receipt locally. Nothing is uploaded.
            </p>
            <div class="export-actions">
              <button class="primary" @click="review.stopChecking">Stop checking</button>
            </div>
          </template>
          <template v-else>
            <div class="file-counts">
              <template v-if="!v.started">
                <div v-for="c in v.counts" :key="c.format">
                  <component :is="c.format === 'portrait' ? Smartphone : Monitor" />{{
                    c.format === 'portrait' ? 'Portrait' : 'Landscape'
                  }}
                  <b :class="{ ghost: checking }">{{ checking ? '–' : c.ready }}</b>
                </div>
              </template>
              <template v-else>
                <p v-if="v.failed || v.mismatched > v.missing || (!v.missing && v.verified)">
                  {{ v.verified }} verified · {{ qty(v.failed, 'transfer') }} failed ·
                  {{ qty(v.mismatched, 'verification issue') }}
                </p>
                <p v-if="v.pendingVerification">
                  {{ qty(v.pendingVerification) }} awaiting verification.
                </p>
                <p v-if="v.ready">
                  {{ qty(v.ready) }} ready
                  {{ v.blocked ? 'but not started' : 'for another download' }}.
                </p>
              </template>
              <p v-if="checking" aria-hidden="true"><i class="ghost" /></p>
              <template v-else-if="!v.started || v.lost">
                <p v-for="c in v.counts.filter((c) => c.missing)" :key="c.format">
                  {{ qty(c.missing, 'clip') }} {{ c.missing === 1 ? 'has' : 'have' }} no
                  {{ c.format }} version.
                </p>
              </template>
            </div>
            <div v-if="v.unresolved && !checking" class="notice" role="status">
              {{ v.checked }} of {{ qty(v.clips.length, 'clip') }} checked.
              {{ qty(v.unresolved, 'check') }} unresolved.
              {{
                v.ready
                  ? 'Downloading now will export only the ready files.'
                  : 'Twitch could not confirm all requested formats.'
              }}
              <button :disabled="busy" @click="check">
                Retry {{ qty(v.unresolved, 'check') }}
              </button>
            </div>
            <p v-if="!checking && !v.ready && !v.started" class="guide-note">
              No files ready.
              {{
                v.unresolved
                  ? 'Retry the unresolved checks.'
                  : 'Return to the library to choose other clips or formats.'
              }}
            </p>
            <Destination v-if="!v.started && (checking || v.ready > 0)" />
            <template v-if="v.started">
              <p v-if="verified && v.sent" class="guide-note">
                All files match. You can restore your download settings now.
              </p>
              <p v-if="folderName" class="guide-note">Destination · {{ folderName }}</p>
              <div v-if="v.manual" class="manual">
                <p>{{ v.manual }}</p>
                <label
                  >Verify local file<input
                    type="file"
                    accept=".mp4,video/mp4"
                    :disabled="busy"
                    @change="picked"
                /></label>
                <p v-if="v.mismatched && !v.missing && !v.unreadable">
                  File does not match. Choose the downloaded MP4.
                </p>
              </div>
            </template>
            <RecoveryActions v-if="v.phase === 'results'" />
            <p v-if="v.issue" role="alert">{{ v.issue }}</p>
            <div v-if="v.phase === 'results' && v.pendingVerification" class="export-actions">
              <button
                :disabled="busy"
                :class="{ primary: !v.ready || v.blocked }"
                @click="finishVerification"
              >
                <FolderCheck />Finish verification
              </button>
            </div>
            <div v-if="!v.started || (v.ready && !v.blocked)" class="export-actions">
              <button class="primary" :disabled="busy || !v.ready || denied" @click="send">
                <LoaderCircle v-if="checking" class="spin" /><Download v-else />{{
                  checking
                    ? 'Preparing download…'
                    : v.ready
                      ? 'Download ' + qty(v.ready)
                      : 'Download files'
                }}
              </button>
            </div>
          </template>
          <p v-if="error" role="alert">{{ error }}</p>
        </section>
        <button class="guide-back" :class="verified ? 'primary' : 'plain'" @click="back">
          <ArrowLeft />Back to library
        </button>
      </div>
      <ExportDetails />
    </div>
  </main>
</template>
