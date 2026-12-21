<script setup lang="ts">
import { ref, watch } from 'vue'
import { ArrowLeft, CheckCircle2 } from '@lucide/vue'
import type { Flow } from './exportDemo'
import ExportDetails from './ExportDetails.vue'
import FileCounts from './FileCounts.vue'
import Destination from './Destination.vue'
import ExportActions from './ExportActions.vue'
import Scene from './Scene.vue'
const { f } = defineProps<{ f: Flow }>()
const expanded = ref(false)
watch(
  () => f.page,
  (page) => (expanded.value = page !== 5),
  { immediate: true },
)
</script>

<template>
  <div class="queue-view">
    <button v-if="f.page !== 2" class="plain" @click="f.go(0)"><ArrowLeft />Clip library</button>
    <h1>{{ f.title }}</h1>
    <div class="queue-grid">
      <section>
        <div v-if="f.page === 5" class="queue-success">
          <CheckCircle2 /><strong>{{ f.summary }}</strong>
          <button class="plain" @click="expanded = !expanded">
            {{ expanded ? 'Hide details' : 'View details' }}
          </button>
        </div>
        <ExportDetails v-if="expanded" :f="f" />
      </section>
      <aside class="queue-aside">
        <h2>{{ f.page === 1 ? 'Your export' : f.page === 4 ? 'Recovery' : 'Export summary' }}</h2>
        <strong aria-live="polite">{{ f.summary }}</strong>
        <div v-if="f.page !== 1" class="meter">
          <div :style="{ width: f.progress + '%' }"></div>
        </div>
        <FileCounts :f="f" />
        <div v-if="f.page === 2" class="now clip">
          <Scene :clip="f.active.clip" />
          <span class="caption"
            ><strong>{{ f.active.clip.title }}</strong
            ><span>{{ f.active.format }}</span></span
          >
        </div>
        <Destination v-if="f.page === 1" :f="f" />
        <p v-else>{{ f.note }}</p>
        <ExportActions :f="f" />
      </aside>
    </div>
  </div>
</template>
