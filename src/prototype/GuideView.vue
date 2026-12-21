<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FolderCheck,
  FolderLock,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
  CircleStop,
} from '@lucide/vue'
import type { StateKey } from './states'
import type { Flow } from './exportDemo'
import Scene from './Scene.vue'
import ExportDetails from './ExportDetails.vue'
import ThumbnailFan from './ThumbnailFan.vue'
import FileCounts from './FileCounts.vue'
import Destination from './Destination.vue'
import ExportActions from './ExportActions.vue'
const { f, scenario } = defineProps<{ f: Flow; scenario: StateKey | '' }>()
const emit = defineEmits<{ go: [string, boolean] }>()
const preparing = computed(() => scenario === 'preparing')
const verifying = computed(() => scenario === 'verifying')
const step = computed(() => Math.min(f.page, 3))
</script>
<template>
  <div class="guide-view">
    <div class="guide-panel">
      <ol class="guide-steps">
        <li
          v-for="(label, i) of ['Review', 'Download', 'Verify']"
          :key="label"
          :class="{ reached: i < step, complete: i + 1 < step || f.page === 5 }"
        >
          <span
            ><Check v-if="i + 1 < step || f.page === 5" /><template v-else>{{
              i + 1
            }}</template></span
          >{{ label }}
        </li>
      </ol>
      <section class="guide-card">
        <ThumbnailFan v-if="f.page === 1" :selection="f.selection" />
        <div v-else-if="f.stopped" class="guide-icon"><CircleStop /></div>
        <div
          v-else-if="f.page === 2"
          class="progress-ring"
          :style="{ '--percent': f.progress + '%' }"
        >
          <strong>{{ f.progress }}%</strong>
        </div>
        <div v-else class="guide-icon">
          <LoaderCircle v-if="verifying" class="spin" />
          <component
            v-else
            :is="f.page === 3 ? FolderCheck : f.page === 4 ? TriangleAlert : CheckCircle2"
          />
        </div>
        <h1 v-if="verifying">Checking your folder</h1>
        <h1 v-else-if="scenario === 'interrupted'" role="alert">3 downloads failed</h1>
        <h1 v-else>{{ f.title }}</h1>
        <p class="guide-summary" aria-live="polite">
          <template v-if="preparing">Checking video formats…</template>
          <template v-else-if="verifying">Comparing {{ f.total }} files locally…</template>
          <template v-else>{{ f.summary }}</template>
        </p>
        <FileCounts v-if="f.page === 1" :f="f" :pending="preparing" />
        <section v-if="f.stopped && f.variant === 1" class="stop-counts">
          <progress :max="f.batch.length" :value="f.done" />
          <span>{{ f.done }} {{ f.sent.toLowerCase() }}</span
          ><span>{{ f.batch.length - f.done }} remaining</span>
        </section>
        <div v-else-if="f.page === 2 && (!f.stopped || f.variant === 2)" class="guide-current">
          <p v-if="f.stopped" class="next-clip">Continue from</p>
          <Scene :clip="f.active.clip" />
          <strong>{{ f.active.clip.title }}</strong>
          <p>{{ f.active.format }}</p>
        </div>
        <div v-if="f.page === 4" class="guide-missing">
          <div v-for="file in f.missing" :key="file.key" class="clip">
            <Scene :clip="file.clip" /><span class="caption"
              ><strong>{{ file.clip.title }}</strong
              ><span>{{ file.format }} · {{ file.clip.day }}</span></span
            >
          </div>
        </div>
        <section v-if="scenario === 'folder'" class="destination folder-error">
          <strong role="alert"><FolderLock />Can’t save to this folder</strong>
          <p>Your browser blocked access. Choose an empty subfolder, such as Desktop › Clips.</p>
          <button @click="emit('go', 'review', true)">Choose another folder</button>
          <button class="plain" @click="emit('go', 'review', false)">Use browser downloads</button>
        </section>
        <Destination v-else-if="f.page === 1" :f="f" />
        <p v-else-if="verifying" class="guide-note">
          Comparing each video with the copy from Twitch. Nothing is uploaded.
        </p>
        <p v-else-if="scenario === 'interrupted'" class="guide-note">
          The connection dropped during the export. Retry just these files. Verified copies will
          stay untouched.
        </p>
        <p v-else class="guide-note">{{ f.note }}</p>
        <div
          v-if="scenario === 'folder' || preparing || verifying || scenario === 'interrupted'"
          class="export-actions"
        >
          <button v-if="verifying" class="primary" @click="emit('go', 'check', false)">
            Stop checking
          </button>
          <button
            v-else-if="scenario === 'interrupted'"
            class="primary"
            @click="emit('go', 'retry', true)"
          >
            <RotateCcw />Retry 3 files
          </button>
          <button v-else disabled class="primary">
            <LoaderCircle v-if="preparing" class="spin" />{{
              preparing ? 'Preparing download…' : 'Download files'
            }}
          </button>
        </div>
        <ExportActions v-else :f="f" />
      </section>
      <button
        v-if="(f.page !== 2 || f.stopped) && f.page !== 5 && !verifying"
        class="plain guide-back"
        @click="f.stopped ? (f.dialog = 'leave') : emit('go', 'library', false)"
      >
        <ArrowLeft />Clip library
      </button>
    </div>
    <ExportDetails :f="f" with-heading :pending="preparing || verifying" />
  </div>
</template>
