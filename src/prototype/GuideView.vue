<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  FolderCheck,
  TriangleAlert,
  ArrowLeft,
} from '@lucide/vue'
import type { Flow } from './exportDemo'
import Scene from './Scene.vue'
import ClipList from './ClipList.vue'
import FileCounts from './FileCounts.vue'
import Destination from './Destination.vue'
import ExportActions from './ExportActions.vue'
const { f } = defineProps<{ f: Flow }>()
const step = computed(() => Math.min(f.page, 3))
const expanded = ref(false)
watch(
  () => f.page,
  () => (expanded.value = false),
)
</script>
<template>
  <div class="guide-view">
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
      <div v-if="f.page === 1" class="pile">
        <Scene v-for="c in f.selection.slice(0, 3)" :key="c.id" :clip="c" />
      </div>
      <div
        v-else-if="f.page === 2"
        class="progress-ring"
        :style="{ '--percent': f.progress + '%' }"
      >
        <strong>{{ f.progress }}%</strong>
      </div>
      <div v-else class="guide-icon">
        <component :is="f.page === 3 ? FolderCheck : f.page === 4 ? TriangleAlert : CheckCircle2" />
      </div>
      <h1>{{ f.title }}</h1>
      <p class="guide-summary" aria-live="polite">{{ f.summary }}</p>
      <FileCounts v-if="f.page === 1" :f="f" />
      <div v-if="f.page === 2" class="guide-current">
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
      <Destination v-if="f.page === 1" :f="f" />
      <p v-else class="guide-note">{{ f.note }}</p>
      <ExportActions :f="f" />
      <button class="details-toggle plain" @click="expanded = !expanded" :aria-expanded="expanded">
        {{ expanded ? 'Hide clip list' : 'View clip list' }}<ChevronDown />
      </button>
      <ClipList v-if="expanded" :f="f" compact />
    </section>
    <button v-if="f.page !== 2 && f.page !== 5" class="plain guide-back" @click="f.go(0)">
      <ArrowLeft />Clip library
    </button>
  </div>
</template>
