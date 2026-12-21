<script setup lang="ts">
// Browse the current library results at /?variant=C&step=preview.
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
function onWheel(event: WheelEvent) {
  const el = event.currentTarget as HTMLElement
  // Keep zoom gestures and horizontal trackpad scrolling native.
  if (
    event.ctrlKey ||
    event.metaKey ||
    Math.abs(event.deltaX) >= Math.abs(event.deltaY) ||
    el.scrollWidth <= el.clientWidth
  )
    return
  const unit =
    event.deltaMode === WheelEvent.DOM_DELTA_LINE
      ? 36
      : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
        ? el.clientWidth
        : 1
  event.preventDefault()
  el.scrollLeft += event.deltaY * unit
}

const dragging = ref(false)
let drag: { id: number; x: number; left: number } | undefined
let suppressClick = false
function startDrag(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return
  suppressClick = false
  const el = event.currentTarget as HTMLElement
  if (
    event.pointerType === 'touch' ||
    el.scrollWidth <= el.clientWidth ||
    event.clientY >= el.getBoundingClientRect().top + el.clientHeight
  )
    return
  // Capture on the thumbnail so a stationary click still activates its button.
  const target = (event.target as Element).closest('button') ?? el
  target.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, left: el.scrollLeft }
}
function moveDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const distance = event.clientX - drag.x
  if (!dragging.value && Math.abs(distance) < 5) return
  dragging.value = true
  suppressClick = true
  const el = event.currentTarget as HTMLElement
  el.scrollLeft = drag.left - distance
}
function endDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  drag = undefined
  dragging.value = false
}
function chooseClip(event: MouseEvent, i: number) {
  if (event.detail && suppressClick) return
  index.value = i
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
    index.value = Math.max(
      0,
      Math.min(rows.length - 1, index.value + (e.key === 'ArrowLeft' ? -1 : 1)),
    )
  }
}
async function sync() {
  const url = new URL(location.href)
  url.searchParams.set('step', 'preview')
  url.searchParams.set('variant', 'C')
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
watch(index, sync)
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
      <section class="preview-card">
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
          <h2>{{ clip.title }}</h2>
          <dl>
            <div v-for="fact in facts" :key="fact.label" :title="fact.label">
              <dt>
                <component :is="fact.icon" /><span>{{ fact.label }}</span>
              </dt>
              <dd>{{ fact.value }}<template v-if="fact.label === 'Views'"> views</template></dd>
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
          <div
            ref="strip"
            class="preview-strip"
            :class="{ dragging }"
            aria-label="Clips in this view"
            @wheel="onWheel"
            @pointerdown="startDrag"
            @pointermove="moveDrag"
            @pointerup="endDrag"
            @pointercancel="endDrag"
            @lostpointercapture="endDrag"
          >
            <button
              v-for="(item, i) in rows"
              :key="item.id"
              class="plain"
              :aria-current="i === index"
              :aria-label="i + 1 + ' of ' + rows.length + ' · ' + item.title"
              :title="item.title"
              @click="chooseClip($event, i)"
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
  </dialog>
</template>
