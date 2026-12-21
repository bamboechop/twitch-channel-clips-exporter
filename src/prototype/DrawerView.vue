<script setup lang="ts">
import { computed, ref, watch, onMounted } from 'vue'
import { ChevronDown, X, Monitor, Smartphone, Check, CircleAlert } from '@lucide/vue'
import { names, qty, type Flow } from './exportDemo'
import Scene from './Scene.vue'
import Destination from './Destination.vue'
import ExportActions from './ExportActions.vue'
const { f } = defineProps<{ f: Flow }>()
const panel = ref<HTMLElement>()
const open = ref('')
const groups = computed(() => {
  if (f.page === 1)
    return [
      ...names.map((label, k) => ({
        label,
        icon: k ? Smartphone : Monitor,
        files: f.files.filter((x) => x.format === label),
      })),
    ].filter((g) => g.files.length)
  const statuses = ['Missing', 'Downloading', 'Paused', 'Queued', f.sent, 'Verified']
  return statuses
    .map((label) => ({
      label,
      icon: label === 'Missing' ? CircleAlert : undefined,
      files: f.files.filter((file) => f.status(file.clip, file.key % 2) === label),
    }))
    .filter((group) => group.files.length)
})
watch(
  () => f.page,
  (page) => {
    open.value = page === 4 ? 'Missing' : ''
    panel.value?.scrollTo(0, 0)
  },
  { immediate: true },
)
onMounted(() => panel.value?.focus({ preventScroll: true }))
</script>
<template>
  <div class="drawer-dim" @click.self="f.page !== 2 && f.go(0)">
    <section
      class="export-drawer"
      role="dialog"
      aria-labelledby="drawer-title"
      @keydown.esc="f.page !== 2 && f.go(0)"
    >
      <header>
        <h1 id="drawer-title">{{ f.title }}</h1>
        <button v-if="f.page !== 2" class="plain" @click="f.go(0)" aria-label="Close export">
          <X />
        </button>
      </header>
      <div class="drawer-body" ref="panel" tabindex="-1">
        <div class="drawer-stats">
          <div class="filmstrip">
            <Scene v-for="c in f.selection.slice(0, 4)" :key="c.id" :clip="c" />
            <span v-if="f.selection.length > 4">+{{ f.selection.length - 4 }}</span>
          </div>
          <strong aria-live="polite">{{ f.summary }}</strong>
          <div v-if="f.page !== 1" class="meter">
            <div :style="{ width: f.progress + '%' }"></div>
          </div>
          <p v-if="f.page !== 1">
            {{ qty(f.wide, 'landscape video') }} · {{ qty(f.tall, 'portrait video') }}
          </p>
        </div>
        <Destination v-if="f.page === 1" :f="f" />
        <p v-else>{{ f.note }}</p>
        <h3>{{ f.page === 1 ? 'Included formats' : 'Files by status' }}</h3>
        <div class="drawer-groups">
          <section v-for="group in groups" :key="group.label">
            <button
              :aria-expanded="open === group.label"
              @click="open = open === group.label ? '' : group.label"
              :class="group.label"
            >
              <component v-if="group.icon" :is="group.icon" />
              <Check v-else-if="group.label === 'Verified'" />
              {{ group.label }}<b>{{ group.files.length }}</b
              ><ChevronDown />
            </button>
            <template v-if="open === group.label">
              <div v-for="file in group.files" :key="file.key" class="clip">
                <Scene :clip="file.clip" /><span class="caption"
                  ><strong>{{ file.clip.title }}</strong>
                  <span>{{ file.format }} · {{ file.clip.day }}</span></span
                >
              </div>
            </template>
          </section>
        </div>
        <p v-if="f.absent" class="hint">
          {{ qty(f.absent, 'clip') }} {{ f.absent === 1 ? 'has' : 'have' }} no portrait version.
        </p>
      </div>
      <ExportActions :f="f" />
    </section>
  </div>
</template>
