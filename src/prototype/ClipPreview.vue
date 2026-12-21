<script setup lang="ts">
// Three ways to review clips in the library at /?variant=A|B|C&step=preview.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Gamepad2,
  Layers,
  Plus,
  UserRound,
  X,
} from '@lucide/vue'
import type { Clip } from './fixtures'
import Scene from './Scene.vue'
import PreviewPlayer from './PreviewPlayer.vue'

const { rows, start, chosen } = defineProps<{ rows: Clip[]; start: number; chosen: Set<number> }>()
const emit = defineEmits<{ toggle: [number]; close: [] }>()
const layouts = ['Focus', 'Details', 'Filmstrip']
const initial = new URLSearchParams(location.search).get('variant')
const layout = ref(Math.max(0, ['A', 'B', 'C'].indexOf(initial ?? '')))
const letter = computed(() => 'ABC'[layout.value])
const index = ref(
  Math.max(
    0,
    rows.findIndex((c) => c.id === start),
  ),
)
const clip = computed(() => rows[index.value])
const selected = computed(() => chosen.has(clip.value.id))
const dialog = ref<HTMLDialogElement>()
const strip = ref<HTMLElement>()
const facts = computed(() => [
  { icon: UserRound, label: 'Clipped by', value: clip.value.creator },
  { icon: Gamepad2, label: 'Game', value: clip.value.game },
  { icon: CalendarDays, label: 'Created', value: clip.value.day },
  { icon: Eye, label: 'Views', value: clip.value.views.toLocaleString('en-US') },
  {
    icon: Layers,
    label: 'Formats',
    value: clip.value.portrait ? 'Landscape + portrait' : 'Landscape only',
  },
])
function cycle(delta: number) {
  layout.value = (layout.value + delta + layouts.length) % layouts.length
}
function onKey(e: KeyboardEvent) {
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey ||
    (e.target as HTMLElement).closest('input, select, textarea, [contenteditable]')
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    cycle(e.key === 'ArrowLeft' ? -1 : 1)
  }
}
async function sync() {
  const url = new URL(location.href)
  url.searchParams.set('step', 'preview')
  url.searchParams.set('variant', letter.value)
  url.searchParams.set('clip', String(clip.value.id))
  history.replaceState(null, '', url)
  await nextTick()
  const active = strip.value?.querySelector<HTMLElement>('[aria-current=true]')
  if (active && strip.value) {
    strip.value.scrollLeft = active.offsetLeft - (strip.value.clientWidth - active.offsetWidth) / 2
  }
}
onMounted(() => {
  dialog.value?.showModal()
  sync()
})
watch([index, layout], sync)
</script>
<template>
  <dialog
    ref="dialog"
    class="preview-dialog"
    aria-label="Clip preview"
    @keydown="onKey"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <div class="preview-stage" @click.self="dialog?.close()">
      <section class="preview-card" :class="'preview-' + letter">
        <strong v-if="layout === 0" class="preview-label">Clip preview</strong>
        <button
          class="plain preview-close"
          autofocus
          aria-label="Close preview"
          @click="dialog?.close()"
        >
          <X />
        </button>
        <PreviewPlayer :key="clip.id" :clip="clip" />
        <div class="preview-info" aria-live="polite">
          <div v-if="layout === 1" class="preview-kicker">Clip details</div>
          <h2>{{ clip.title }}</h2>
          <dl>
            <div v-for="fact in facts" :key="fact.label" :title="fact.label">
              <dt>
                <component :is="fact.icon" /><span>{{ fact.label }}</span>
              </dt>
              <dd>
                {{ fact.value
                }}<template v-if="fact.label === 'Views' && layout !== 1"> views</template>
              </dd>
            </div>
          </dl>
        </div>
        <button
          class="preview-pick"
          :aria-pressed="selected"
          :title="selected ? 'Deselect clip' : 'Select clip'"
          @click="emit('toggle', clip.id)"
        >
          <Check v-if="selected" /><Plus v-else />{{ selected ? 'Selected' : 'Select clip' }}
        </button>
        <div class="preview-pager">
          <button class="plain" aria-label="Previous clip" :disabled="!index" @click="index--">
            <ChevronLeft />
          </button>
          <span v-if="layout !== 2"
            >{{ index + 1 }} <span>of {{ rows.length }}</span></span
          >
          <div v-else ref="strip" class="preview-strip" aria-label="Clips in this view">
            <button
              v-for="(item, i) in rows"
              :key="item.id"
              class="plain"
              :aria-current="i === index"
              :aria-label="i + 1 + ' of ' + rows.length + ' · ' + item.title"
              :title="item.title"
              @click="index = i"
            >
              <Scene :clip="item" />
              <span v-if="chosen.has(item.id)"><Check /></span>
            </button>
          </div>
          <button
            class="plain"
            aria-label="Next clip"
            :disabled="index === rows.length - 1"
            @click="index++"
          >
            <ChevronRight />
          </button>
        </div>
      </section>
    </div>
    <nav class="prototype-switch" aria-label="Clip preview variants">
      <span>Prototype</span>
      <button aria-label="Previous variant" @click="cycle(-1)"><ChevronLeft /></button>
      <b>{{ letter }} · {{ layouts[layout] }}</b>
      <button aria-label="Next variant" @click="cycle(1)"><ChevronRight /></button>
    </nav>
  </dialog>
</template>
