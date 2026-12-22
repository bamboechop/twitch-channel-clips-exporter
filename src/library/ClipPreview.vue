<script setup lang="ts">
import { t, quantity, number } from '../i18n'
import { cycleFocus } from '../ui/dialogFocus'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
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
import { useApp } from '../app/context'
import { clipDate, clipDuration, clipTitle, creatorName, gameName, type LibraryClip } from './clips'
import { clipEmbed, clipLink } from '../twitch/embed'
import ClipThumbnail from './ClipThumbnail.vue'
import './preview.css'

const { rows, start } = defineProps<{ rows: readonly LibraryClip[]; start: string }>()
const emit = defineEmits<{ close: [] }>()
const { hasSelection, toggle } = useApp().library
const index = ref(
  Math.max(
    0,
    rows.findIndex((clip) => clip.id === start),
  ),
)
const clip = computed(() => rows[index.value])
const selected = computed(() => hasSelection(clip.value.id))
const dialog = ref<HTMLDialogElement>()
const player = ref<HTMLElement>()
const strip = ref<HTMLElement>()
const scroll = ref(0)
const stride = ref(114)
const stripWidth = ref(0)
const playerWidth = ref(0)
const embedError = ref(false)
const source = computed(() => clipEmbed(clip.value, location))
const play = computed(() => playerWidth.value >= 400 && source.value && !embedError.value)
const first = computed(() => Math.max(0, Math.floor(scroll.value / stride.value) - 2))
const tiles = computed(() => {
  const end = Math.min(rows.length, Math.ceil((scroll.value + stripWidth.value) / stride.value) + 2)
  return rows.slice(first.value, end).map((clip, offset) => ({ clip, index: first.value + offset }))
})
const facts = computed(() => [
  { icon: UserRound, label: t('preview.clipped'), value: creatorName(clip.value) },
  { icon: Gamepad2, label: t('common.game'), value: gameName(clip.value) },
  { icon: CalendarDays, label: t('common.created'), value: clipDate(clip.value) },
  {
    icon: Eye,
    label: t('common.views'),
    value: quantity('preview.views', clip.value.view_count || 0),
  },
  { icon: Layers, label: t('preview.formats'), value: t('preview.review') },
])

function syncScroll() {
  if (strip.value) scroll.value = strip.value.scrollLeft
}
function reveal() {
  const el = strip.value
  if (!el) return
  const left = index.value * stride.value + 5
  if (left < el.scrollLeft || left + stride.value > el.scrollLeft + el.clientWidth)
    el.scrollLeft = left - (el.clientWidth - stride.value) / 2
  syncScroll()
}
let observer: ResizeObserver | undefined
onMounted(() => {
  dialog.value?.showModal()
  observer = new ResizeObserver(() => {
    if (!strip.value || !player.value) return
    const width = parseFloat(getComputedStyle(strip.value).getPropertyValue('--tile-width'))
    stride.value = width + 10
    stripWidth.value = strip.value.clientWidth
    playerWidth.value = player.value.clientWidth
    reveal()
  })
  if (strip.value) observer.observe(strip.value)
  if (player.value) observer.observe(player.value)
})
onBeforeUnmount(() => {
  observer?.disconnect()
  if (dialog.value?.open) dialog.value.close()
})
async function choose(i: number, focus = false) {
  const target = Math.max(0, Math.min(rows.length - 1, i))
  if (target === index.value) return
  index.value = target
  embedError.value = false
  reveal()
  if (focus) {
    await nextTick()
    strip.value
      ?.querySelector<HTMLButtonElement>('[aria-current=true]')
      ?.focus({ preventScroll: true })
  }
}
function onKey(event: KeyboardEvent) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  event.preventDefault()
  void choose(
    index.value + (event.key === 'ArrowLeft' ? -1 : 1),
    !!strip.value?.contains(event.target as Node),
  )
}
function onWheel(event: WheelEvent) {
  const el = event.currentTarget as HTMLElement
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
  drag = { id: event.pointerId, x: event.clientX, left: el.scrollLeft }
}
function moveDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  const distance = event.clientX - drag.x
  const el = event.currentTarget as HTMLElement
  if (!dragging.value) {
    if (Math.abs(distance) < 5) return
    el.setPointerCapture(event.pointerId)
    dragging.value = suppressClick = true
  }
  el.scrollLeft = drag.left - distance
}
function endDrag(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return
  drag = undefined
  dragging.value = false
}
function chooseTile(event: MouseEvent, i: number) {
  if (!event.detail || !suppressClick) void choose(i)
}
</script>

<template>
  <dialog
    @keydown.tab="cycleFocus"
    ref="dialog"
    class="preview-dialog"
    :aria-label="t('preview.title')"
    @keydown="onKey"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <div class="preview-stage" @click.self="dialog?.close()">
      <section class="preview-card">
        <button
          class="plain preview-close"
          autofocus
          :aria-label="t('preview.close')"
          @click="dialog?.close()"
        >
          <X />
        </button>
        <div ref="player" class="clip-player" :class="{ 'has-player': play }">
          <iframe
            v-if="play"
            :key="clip.id"
            :src="source"
            :title="t('preview.player', { title: clipTitle(clip) })"
            allow="fullscreen"
            allowfullscreen
            referrerpolicy="origin"
            @error="embedError = true"
          ></iframe>
          <template v-else>
            <ClipThumbnail :clip="clip" eager />
            <p>
              {{ playerWidth && playerWidth < 400 ? t('preview.wider') : t('preview.unavailable') }}
            </p>
            <a
              class="preview-twitch"
              :href="clipLink(clip)"
              target="_blank"
              rel="noopener noreferrer"
              >{{ t('preview.open') }}</a
            >
          </template>
        </div>
        <div class="preview-info" aria-live="polite">
          <h2>{{ clipTitle(clip) }}</h2>
          <dl>
            <div v-for="fact in facts" :key="fact.label" :title="fact.label">
              <dt>
                <component :is="fact.icon" /><span>{{ fact.label }}</span>
              </dt>
              <dd>{{ fact.value }}</dd>
            </div>
          </dl>
          <a
            v-if="play"
            class="preview-twitch"
            :href="clipLink(clip)"
            target="_blank"
            rel="noopener noreferrer"
            >{{ t('preview.open') }}</a
          >
        </div>
        <button
          class="preview-pick"
          :aria-pressed="selected"
          :title="selected ? t('preview.deselect') : t('preview.select')"
          @click="toggle(clip.id)"
        >
          <Check v-if="selected" /><Plus v-else />{{
            selected ? t('preview.selected') : t('preview.select')
          }}
        </button>
        <div class="preview-pager">
          <button
            class="plain"
            :aria-label="t('preview.previous')"
            :disabled="!index"
            @click="choose(index - 1)"
          >
            <ChevronLeft />
          </button>
          <div
            ref="strip"
            class="preview-strip"
            :class="{ dragging }"
            :aria-label="t('preview.list')"
            role="group"
            tabindex="0"
            @scroll.passive="syncScroll"
            @wheel="onWheel"
            @dragstart.prevent
            @pointerdown="startDrag"
            @pointermove="moveDrag"
            @pointerup="endDrag"
            @pointercancel="endDrag"
            @lostpointercapture="endDrag"
            @pointerleave="!dragging && endDrag($event)"
          >
            <div class="preview-track" :style="{ width: rows.length * stride + 'px' }">
              <button
                v-for="tile in tiles"
                :key="tile.clip.id"
                class="plain"
                :style="{ left: tile.index * stride + 5 + 'px' }"
                :tabindex="tile.index === index ? 0 : -1"
                :aria-current="tile.index === index"
                :aria-label="
                  t('common.of', { current: number(tile.index + 1), total: number(rows.length) }) +
                  ' · ' +
                  clipTitle(tile.clip) +
                  ' · ' +
                  clipDuration(tile.clip) +
                  (hasSelection(tile.clip.id) ? ' · ' + t('preview.selected') : '')
                "
                :title="clipTitle(tile.clip)"
                @click="chooseTile($event, tile.index)"
              >
                <ClipThumbnail :clip="tile.clip" />
                <span v-if="hasSelection(tile.clip.id)" class="preview-selected" aria-hidden="true"
                  ><Check
                /></span>
              </button>
            </div>
          </div>
          <button
            class="plain"
            :aria-label="t('preview.next')"
            :disabled="index === rows.length - 1"
            @click="choose(index + 1)"
          >
            <ChevronRight />
          </button>
        </div>
      </section>
    </div>
  </dialog>
</template>
