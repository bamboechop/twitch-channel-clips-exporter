<script setup lang="ts">
import { t, number, clipsCount, quantity, transfers, files, localizeError, region } from '../i18n'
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
  if (!v.value.started) return t('common.review')
  if (checking.value) return t('review.checking')
  const state = v.value
  if (state.phase === 'pausing') return t('review.pausing')
  if (state.phase === 'paused') return t('review.paused')
  if (state.phase === 'canceling') return t('review.canceling')
  if (state.phase === 'canceled') return t('review.canceled')
  if (state.phase === 'offline') return t('review.offline')
  if (state.phase === 'blocked') return state.blocked ? t('review.blocked') : t('review.restored')
  if (downloading.value && state.kind === 'retry') return t('review.retrying')
  if (downloading.value && state.kind === 'remaining') return t('review.remaining')
  if (downloading.value && v.value.additionalBatch)
    return v.value.total === 1 ? t('review.another') : t('review.additional')
  if (downloading.value) return t('review.downloading')
  if (verifying.value) return t('review.verifying')
  if (state.missing)
    return state.missing === 1
      ? t('review.missingOne')
      : t('review.missing', { files: files(state.missing) })
  if (partial.value) return t('review.incomplete')
  if (verified.value) return v.value.verified === 1 ? t('review.verified') : t('review.allVerified')
  return v.value.sent ? t('review.sent') : t('review.saved')
})
const heading = ref<HTMLElement>()
onMounted(() => heading.value?.focus({ preventScroll: true }))
watch(
  () => v.value?.phase,
  async () => {
    await nextTick()
    if (document.activeElement === document.body && !document.querySelector('dialog[open]'))
      heading.value?.focus()
  },
)
const summary = computed(() => {
  const state = v.value
  const done = number(state.done)
  const total = files(state.total)
  if (checking.value)
    return t('review.checkingVideo', {
      checked: number(state.checked),
      total: number(state.clips.length),
    })
  if (!state.additionalBatch && ['canceled', 'blocked'].includes(state.phase))
    return transfers(state.sent + state.saved, state.overall, !!folderName.value)
  if (downloading.value)
    return t(state.additionalBatch ? 'review.processedHere' : 'review.processed', { done, total })
  if (verifying.value)
    return state.verifyingCount
      ? t('review.checked', {
          done: number(state.checkedFiles),
          total: files(state.verifyingCount),
        })
      : t('review.reading')
  if (!state.started)
    return t('review.summary', { files: files(state.ready), clips: clipsCount(state.clips.length) })
  if (state.missing)
    return t('review.verifiedOf', { done: number(state.verified), total: files(state.overall) })
  return transfers(state.sent + state.saved, state.overall, !!folderName.value)
})
const decimal = computed(
  () => new Intl.NumberFormat(region.value, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
)
function size(bytes: number) {
  return bytes >= 1e6
    ? decimal.value.format(bytes / 1e6) + ' MB'
    : decimal.value.format(bytes / 1e3) + ' KB'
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
            v-for="(label, i) of [t('review.review'), t('review.download'), t('review.verify')]"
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
            aria-describedby="export-summary"
            :aria-label="v.additionalBatch ? t('review.batch') : t('review.progress')"
            :aria-valuenow="percent"
            :style="{ '--percent': percent + '%' }"
          >
            <strong
              >{{ percent }}%<small v-if="v.additionalBatch">{{
                t('review.thisBatch')
              }}</small></strong
            >
          </div>
          <div v-else class="guide-icon">
            <LoaderCircle v-if="verifying || checking" class="spin" /><TriangleAlert
              v-else-if="partial"
            /><CheckCircle2 v-else-if="verified" /><FolderCheck v-else />
          </div>
          <h1 tabindex="-1" ref="heading">{{ title }}</h1>
          <p class="guide-summary" id="export-summary">{{ summary }}</p>
          <template v-if="downloading">
            <div v-if="v.current" class="guide-current">
              <p v-if="v.phase === 'canceled'" class="next-clip">{{ t('review.continueFrom') }}</p>
              <ClipThumbnail :clip="v.current.clip" /><strong>{{
                clipTitle(v.current.clip)
              }}</strong>
              <p>
                {{ t('review.' + v.current.format) }}
                {{ v.retrying ? t('review.retryTransfer') : localizeError(v.waitingFor) }}
              </p>
            </div>
            <p
              v-if="!v.additionalBatch && !['canceled', 'blocked'].includes(v.phase)"
              class="guide-note"
            >
              {{
                t('review.counts', {
                  done: number(v.sent + v.saved),
                  action: folderName ? t('common.saved') : t('common.sent'),
                  failed: number(v.failed),
                })
              }}
            </p>
            <div v-if="v.phase === 'download'" class="transfer-metrics">
              <p v-if="metrics.speed">{{ size(metrics.speed) }}/s</p>
              <p v-if="metrics.total && metrics.seconds">
                {{
                  t(v.additionalBatch ? 'review.estimateBatch' : 'review.estimate', {
                    size: size(metrics.total),
                    seconds: number(Math.ceil(metrics.seconds)),
                  })
                }}
              </p>
            </div>
          </template>
          <div v-if="(downloading && v.additionalBatch) || verifying" class="guide-note">
            <strong>{{ t('review.overall') }}</strong>
            <p>{{ transfers(v.saved + v.sent, v.scheduled, !!folderName) }}</p>
            <p>
              {{ t('review.verifiedCount', { n: number(v.verified) }) }} ·
              {{ quantity('review.transfers', v.failed) }}
            </p>
            <p v-if="v.mismatched">{{ quantity('review.issues', v.mismatched) }}</p>
            <p v-if="v.unavailableScheduled">
              {{ t('review.unavailable', { files: files(v.unavailableScheduled) }) }}
            </p>
            <p v-if="v.unresolved">
              {{ t('review.unresolved', { clips: clipsCount(v.unresolved) }) }}
            </p>
          </div>
          <TransferActions v-if="downloading" />
          <template v-else-if="verifying">
            <p class="guide-note">
              {{ t('review.compare') }}
            </p>
            <div class="export-actions">
              <button class="primary" @click="review.stopChecking">{{ t('review.stop') }}</button>
            </div>
          </template>
          <template v-else>
            <div class="file-counts">
              <template v-if="!v.started">
                <div v-for="c in v.counts" :key="c.format">
                  <component :is="c.format === 'portrait' ? Smartphone : Monitor" />{{
                    c.format === 'portrait' ? t('common.portrait') : t('common.landscape')
                  }}
                  <b :class="{ ghost: checking }">{{ checking ? '–' : number(c.ready) }}</b>
                </div>
              </template>
              <template v-else>
                <p v-if="v.failed || v.mismatched > v.missing || (!v.missing && v.verified)">
                  {{ t('review.verifiedCount', { n: number(v.verified) }) }} ·
                  {{ quantity('review.transfers', v.failed) }} ·
                  {{ quantity('review.issues', v.mismatched) }}
                </p>
                <p v-if="v.pendingVerification">
                  {{ t('review.pending', { files: files(v.pendingVerification) }) }}
                </p>
                <p v-if="v.ready">
                  {{
                    t(v.blocked ? 'review.blockedReady' : 'review.moreReady', {
                      files: files(v.ready),
                    })
                  }}
                </p>
              </template>
              <p v-if="checking" aria-hidden="true"><i class="ghost" /></p>
              <template v-else-if="!v.started || v.lost">
                <p v-for="c in v.counts.filter((c) => c.missing)" :key="c.format">
                  {{
                    quantity(
                      c.format === 'portrait' ? 'review.noPortrait' : 'review.noLandscape',
                      c.missing,
                    )
                  }}
                </p>
              </template>
            </div>
            <div v-if="v.unresolved && !checking" class="notice" role="status">
              {{
                t('review.checkedClips', {
                  done: number(v.checked),
                  total: clipsCount(v.clips.length),
                })
              }}
              {{ quantity('review.checks', v.unresolved) }}
              {{ v.ready ? t('review.readyOnly') : t('review.unconfirmed') }}
              <button :disabled="busy" @click="check">
                {{ quantity('review.checkAgain', v.unresolved) }}
              </button>
            </div>
            <p v-if="!checking && !v.ready && !v.started" class="guide-note">
              {{ t('review.noneReady') }}
              {{ v.unresolved ? t('review.retryChecks') : t('review.return') }}
            </p>
            <Destination v-if="!v.started && (checking || v.ready > 0)" />
            <template v-if="v.started">
              <p v-if="verified && v.sent" class="guide-note">
                {{ t('review.restore') }}
              </p>
              <p v-if="folderName" class="guide-note">
                {{ t('review.destination', { folder: folderName }) }}
              </p>
              <div v-if="v.manual" class="manual">
                <p>{{ v.manual }}</p>
                <label
                  >{{ t('review.verifyLocal')
                  }}<input type="file" accept=".mp4,video/mp4" :disabled="busy" @change="picked"
                /></label>
                <p v-if="v.mismatched && !v.missing && !v.unreadable">
                  {{ t('review.mismatch') }}
                </p>
              </div>
            </template>
            <RecoveryActions v-if="v.phase === 'results'" />
            <p v-if="v.issue" role="alert">{{ localizeError(v.issue) }}</p>
            <div v-if="v.phase === 'results' && v.pendingVerification" class="export-actions">
              <button
                :disabled="busy"
                :class="{ primary: !v.ready || v.blocked }"
                @click="finishVerification"
              >
                <FolderCheck />{{ t('review.finish') }}
              </button>
            </div>
            <div v-if="!v.started || (v.ready && !v.blocked)" class="export-actions">
              <button class="primary" :disabled="busy || !v.ready || denied" @click="send">
                <LoaderCircle v-if="checking" class="spin" /><Download v-else />{{
                  checking
                    ? t('review.preparing')
                    : v.ready
                      ? t('review.start', { files: files(v.ready) })
                      : t('review.downloadFiles')
                }}
              </button>
            </div>
          </template>
          <p v-if="error" role="alert">{{ localizeError(error) }}</p>
        </section>
        <button class="guide-back" :class="verified ? 'primary' : 'plain'" @click="back">
          <ArrowLeft />{{ t('common.backLibrary') }}
        </button>
      </div>
      <ExportDetails />
    </div>
  </main>
</template>
