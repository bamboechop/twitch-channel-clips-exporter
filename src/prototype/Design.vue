<script setup lang="ts">
// Collapsible filters for the library prototype at /?variant=B&step=library&sample=large.
import { ref, computed, watch, nextTick } from 'vue'
import {
  ArrowRight,
  ArrowUpRight,
  LogOut,
  LoaderCircle,
  TriangleAlert,
  RotateCcw,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  Layers,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  X,
} from '@lucide/vue'
import LibraryTable from './VariantA.vue'
import LandingPage from './LandingPage.vue'
import GuideView from './GuideView.vue'
import { createFlow, qty } from './exportDemo'
import Scene from './Scene.vue'
import ClipPreview from './ClipPreview.vue'
import PrototypeSwitcher from './PrototypeSwitcher.vue'
import StateIllustrated from './StateIllustrated.vue'
import { isState, states, useStates } from './states'
import LibraryTools from './LibraryTools.vue'
import LibraryPages from './LibraryPages.vue'
import LibraryFilters from './LibraryFilters.vue'
import { columns, useLibrary } from './library'
import { clips as trial, largeLibrary, steps, type Clip } from './fixtures'
import './prototype.css'
import './export.css'
import './landing.css'
import './states.css'
import './preview.css'
import './library.css'
document.title = 'Channel Clips Exporter · UI prototype'

const params = new URLSearchParams(location.search)
const large = ref(params.get('sample') === 'large')
const clips = computed(() => (large.value ? largeLibrary : trial))
const mode = ref(2)
const formats = ['Landscape', 'Portrait', 'Both formats']
const chosen = ref(new Set(large.value ? [] : trial.map((c) => c.id)))
const selection = computed(() => clips.value.filter((c) => chosen.value.has(c.id)))
const n = computed(() => chosen.value.size)

const f = createFlow(selection, mode, () => jump('verifying', true))
const welcome = ref(['welcome', null].includes(new URLSearchParams(location.search).get('step')))
const screen = computed(() => (welcome.value ? -1 : f.page))
const noun = computed(() => qty(n.value, 'clip'))
const {
  state,
  illustrated,
  current: demoScreen,
  loading,
  jump,
  finish,
} = useStates(screen, navigate)
const signedOut = computed(() =>
  illustrated.value ? states[illustrated.value].area === 'Sign in' : welcome.value,
)
const pendingLibrary = computed(() => state.value === 'loading' || state.value === 'partial')
const keepLoaded = ref(false)
const lib = useLibrary(clips, chosen)
const panel = ref<HTMLElement>()
function closePanel() {
  lib.open = false
  document.getElementById('filter-trigger')?.focus({ preventScroll: true })
}
watch(
  () => lib.open,
  async (open) => {
    if (open) {
      await nextTick()
      panel.value?.focus({ preventScroll: true })
    }
  },
)
const filtered = computed(() => lib.filtered)
const only = computed({ get: () => lib.filters.only, set: (value) => (lib.filters.only = value) })
const visibleRows = computed(() => {
  if (!pendingLibrary.value) return lib.rows
  return state.value === 'partial' || keepLoaded.value ? clips.value.slice(0, 8) : []
})
function retryLibrary() {
  keepLoaded.value = true
  jump('loading', true)
}
const help = ref<HTMLDialogElement>()
const preview = ref<{ rows: Clip[]; start: number }>()
function clearSelection() {
  chosen.value.clear()
  only.value = false
}
function toggle(id: number) {
  if (chosen.value.has(id)) chosen.value.delete(id)
  else chosen.value.add(id)
}
function resetFilters() {
  lib.open = false
  lib.clear()
  lib.page = 1
  lib.sort = 'date'
  lib.desc = true
}
function changeInventory(big: boolean) {
  large.value = big
  const url = new URL(location.href)
  if (big) url.searchParams.set('sample', 'large')
  else url.searchParams.delete('sample')
  history.replaceState(null, '', url)
  chosen.value = new Set(big ? [] : trial.map((c) => c.id))
  resetFilters()
  mode.value = 2
}
watch(filtered, (list) => {
  if (list.length && state.value === 'nomatch') jump('library')
})
function open(c: Clip) {
  // Keep the browsing order even if the user deselects a clip in Selected only.
  preview.value = { rows: filtered.value, start: c.id }
}
function closePreview() {
  preview.value = undefined
  const url = new URL(location.href)
  url.searchParams.set('step', demoScreen.value)
  url.searchParams.delete('clip')
  history.replaceState(null, '', url)
  if (document.activeElement === document.body) {
    document.querySelector<HTMLElement>('.toolbar input')?.focus({ preventScroll: true })
  }
}

function navigate(key: string) {
  if (key === 'welcome') return reset()
  welcome.value = false
  if (key === 'retry') return f.go(2, true)
  const page = steps.indexOf(key)
  if (page === 3 && f.page === 3) return
  if (page && !f.total) {
    chosen.value = new Set(clips.value.map((c) => c.id))
    mode.value = 2
  }
  f.go(page)
}
function chooseScenario(key: string) {
  if (key === 'preview') {
    if (!filtered.value.length) resetFilters()
    jump('library')
    open(filtered.value[0])
    return
  }
  if (key === 'large') {
    changeInventory(true)
    jump('library')
    window.scrollTo(0, 0)
    return
  }
  if (
    large.value &&
    ['library', 'interrupted', 'partial', 'portrait', 'empty', 'welcome'].includes(key)
  )
    changeInventory(false)
  keepLoaded.value = false
  if (state.value === 'nomatch' || ['loading', 'partial'].includes(key)) resetFilters()
  if (isState(key)) {
    f.go(0)
    if (key === 'nomatch') {
      welcome.value = false
      resetFilters()
      lib.filters.query = 'Minecraft'
    } else if (['portrait', 'interrupted', 'empty'].includes(key) || !f.total) {
      resetFilters()
      chosen.value = new Set(clips.value.map((c) => c.id))
      mode.value = 2
    }
    if (key === 'portrait') {
      chosen.value = new Set(clips.value.filter((c) => !c.portrait).map((c) => c.id))
      mode.value = 1
    }
  }
  jump(key)
}
if (state.value) chooseScenario(state.value)
if (params.get('step') === 'preview')
  open(clips.value[Number(params.get('clip'))] ?? clips.value[0])
function recover(key: string, primary: boolean) {
  if (state.value === 'portrait' && primary) mode.value = 0
  if (state.value === 'folder') f.folder = primary
  if (key === 'connecting') reset()
  jump(key, true)
}
function reset() {
  keepLoaded.value = false
  welcome.value = true
  if (large.value) changeInventory(false)
  resetFilters()
  chosen.value = new Set(clips.value.map((c) => c.id))
  mode.value = 2

  f.go(0)
  window.scrollTo(0, 0)
}
</script>
<template>
  <div class="proto layout0" :class="{ 'signed-out': signedOut && !state }">
    <header class="top">
      <div class="container">
        <div class="wordmark">
          <svg width="35" height="35" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <rect width="36" height="36" rx="10" fill="#8c55fa" />
            <path d="M8 11a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4H8z" fill="#fff" />
            <path d="M14 9l-3 6m11-6-3 6" stroke="#8c55fa" stroke-width="2.6" />
            <path
              d="M9 18v7a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-7m-9 0v9m-4-4 4 4 4-4"
              stroke="white"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
            /></svg
          >Channel Clips Exporter
        </div>
        <div v-if="signedOut" class="welcome-links">
          <button class="plain" @click="help?.showModal()">How it works</button>
          <a
            href="https://github.com/bamboechop/twitch-channel-clips-exporter"
            target="_blank"
            rel="noopener noreferrer"
            >GitHub <ArrowUpRight
          /></a>
        </div>
        <div v-else class="account">
          <button class="plain" @click="help?.showModal()">How it works</button><i></i
          ><b class="avatar">B</b><strong>bamboechop</strong>
          <button
            class="plain sign-out"
            aria-label="Sign out"
            title="Sign out"
            @click="jump('welcome')"
          >
            <LogOut />
          </button>
        </div>
      </div>
    </header>

    <StateIllustrated v-if="illustrated" :scenario="illustrated" @go="recover" />
    <LandingPage v-else-if="welcome" @connect="jump('connecting', true)" />
    <main
      v-else-if="!f.page"
      class="container library-page"
      :class="{ 'filters-open': lib.open, 'library-pending': pendingLibrary }"
    >
      <div class="pageTitle library-title">
        <h1>
          Clip library <span v-if="pendingLibrary" class="ghost" aria-hidden="true"></span
          ><span v-else>{{ clips.length }}</span>
        </h1>
        <button
          :disabled="pendingLibrary || (!n && !only)"
          class="plain"
          :class="{ highlight: only }"
          @click="only = !only"
        >
          <Layers />{{ only ? 'Show all clips' : 'Selected only' }}
          <b v-if="pendingLibrary" class="ghost" aria-hidden="true"></b><b v-else>{{ n }}</b>
        </button>
      </div>
      <LibraryTable>
        <template #sidebar>
          <div class="filter-track" :inert="!lib.open || pendingLibrary">
            <aside
              id="filter-panel"
              ref="panel"
              class="filter-sidebar"
              aria-label="Filter clips"
              tabindex="-1"
              @keydown.esc="closePanel"
            >
              <div>
                <strong><SlidersHorizontal />Filters</strong>
                <button class="plain" :disabled="!lib.activeCount" @click="lib.clearAdvanced()">
                  Clear
                </button>
                <button class="plain" aria-label="Close filters" @click="closePanel"><X /></button>
              </div>
              <LibraryFilters :lib="lib" />
            </aside>
          </div>
        </template>
        <template #controls>
          <div :inert="pendingLibrary">
            <LibraryTools :lib="lib" />
            <LibraryPages v-if="filtered.length && !pendingLibrary" :lib="lib" />
            <div v-else class="pages-placeholder"></div>
          </div>
        </template>
        <template #footer
          ><LibraryPages v-if="filtered.length && !pendingLibrary" :lib="lib"
        /></template>
        <template #bulk>
          <div v-if="state === 'loading'" class="bulk loading-clips">
            <span role="status"
              ><LoaderCircle class="spin" />{{
                keepLoaded ? 'Finding older clips…' : 'Finding your clips…'
              }}</span
            >
            <button class="plain" @click="jump('welcome')">Cancel and sign out</button>
          </div>
          <div v-else-if="state === 'partial'" class="bulk incomplete-clips">
            <span role="alert"
              ><TriangleAlert /><span
                >Only 8 clips loaded.<span class="extra-context">
                  Twitch stopped responding.</span
                ></span
              ></span
            >
            <button class="plain" aria-label="Retry remaining clips" @click="retryLibrary">
              <RotateCcw /><span>Retry<span class="extra-context"> remaining clips</span></span>
            </button>
          </div>
          <div v-else-if="filtered.length" class="bulk library-bulk">
            <label>
              <input
                type="checkbox"
                :checked="lib.onPage === lib.rows.length"
                :indeterminate="lib.onPage > 0 && lib.onPage < lib.rows.length"
                @change="lib.bulk(false)"
              />
              This page ({{ lib.rows.length }})
            </label>
            <button class="plain" @click="lib.bulk(true)">
              {{ lib.shown === filtered.length ? 'Deselect' : 'Select' }} all
              {{ filtered.length }} matching
            </button>
            <button class="plain" v-if="n" @click="clearSelection">Clear all ({{ n }})</button>
          </div>
        </template>
        <template #table>
          <StateIllustrated v-if="!filtered.length" scenario="nomatch" @go="resetFilters" />
          <div v-else class="gridrow labels">
            <span></span
            ><span v-for="(label, key) in columns" :key="key"
              ><button
                class="plain column-sort"
                :class="{ highlight: lib.sort === key }"
                :disabled="pendingLibrary"
                :aria-label="'Sort by ' + label"
                @click="lib.order(key)"
              >
                {{ label }}
                <component
                  :is="lib.sort !== key ? ArrowUpDown : lib.desc ? ArrowDown : ArrowUp"
                /></button
            ></span>
          </div>
          <div
            v-for="c in visibleRows"
            :inert="pendingLibrary"
            :key="c.id"
            class="gridrow item"
            :class="{ selected: !pendingLibrary && chosen.has(c.id) }"
          >
            <input
              type="checkbox"
              :aria-label="'Select ' + c.title"
              :checked="!pendingLibrary && chosen.has(c.id)"
              @change="toggle(c.id)"
            />
            <button class="clip plain" aria-haspopup="dialog" @click="open(c)">
              <Scene :clip="c" /><span class="caption"
                ><strong>{{ c.title }}</strong
                ><span>by {{ c.creator }}</span></span
              >
            </button>
            <span>{{ c.game }}</span
            ><span>{{ c.views.toLocaleString('en-US') }}</span
            ><span>{{ c.day }}</span>
          </div>
          <template v-if="state === 'loading'">
            <div
              v-for="i in 14"
              :key="'row-' + i"
              class="gridrow item placeholder-row"
              aria-hidden="true"
            >
              <i class="ghost ghost-check" />
              <div class="clip">
                <i class="scene ghost" />
                <div class="caption">
                  <i class="ghost" :style="{ width: [48, 64, 39, 72, 56][i % 5] + '%' }" />
                  <i class="ghost" :style="{ width: [24, 31, 20][i % 3] + '%' }" />
                </div>
              </div>
              <i class="ghost" style="width: 58%" />
              <i class="ghost" style="width: 48%" />
              <i class="ghost" style="width: 74%" />
            </div>
          </template>
        </template>

        <template #selection>
          <div class="summary" :inert="pendingLibrary">
            <div class="summarytop">
              <strong>Your export</strong
              ><span v-if="pendingLibrary" class="ghost" aria-hidden="true"></span
              ><span v-else>{{ noun }}</span>
            </div>
            <p v-if="n > lib.shown" class="hint">{{ n - lib.shown }} outside current filters</p>
            <div class="seg" aria-label="Export format">
              <button
                v-for="(label, i) in formats"
                :key="label"
                :aria-pressed="mode === i"
                @click="mode = i"
              >
                <component :is="[Monitor, Smartphone, Layers][i]" />{{ label }}
                <Check v-if="mode === i" />
              </button>
            </div>
            <div class="numbers">
              <div v-if="mode !== 1">
                Landscape <i v-if="pendingLibrary" class="ghost" /><b v-else>{{ f.wide }}</b>
              </div>
              <div v-if="mode !== 0">
                Portrait <i v-if="pendingLibrary" class="ghost" /><b v-else>{{ f.tall }}</b>
              </div>
              <div>
                Total videos <i v-if="pendingLibrary" class="ghost" /><strong v-else>{{
                  f.total
                }}</strong>
              </div>
            </div>
            <p v-if="pendingLibrary && f.absent" class="hint"><i class="ghost" /></p>
            <p v-else-if="f.absent" class="hint">
              {{ qty(f.absent, 'clip') }} {{ f.absent === 1 ? 'has' : 'have' }} no portrait version.
            </p>
            <p v-if="!n" class="hint">Select clips to review your export.</p>
            <button
              class="primary"
              :disabled="pendingLibrary || !n"
              @click="jump(f.total ? 'preparing' : 'portrait', !!f.total)"
            >
              Review export <ArrowRight />
            </button>
          </div>
        </template>
      </LibraryTable>
    </main>
    <div
      v-else
      class="export-view"
      :class="{ issue: f.page === 4 || state === 'folder', success: f.page === 5 }"
    >
      <GuideView :f="f" :scenario="state" @go="recover" />
    </div>
    <ClipPreview
      v-if="preview"
      v-bind="preview"
      :chosen="chosen"
      @toggle="toggle"
      @close="closePreview"
    />
    <dialog ref="help">
      <div class="line">
        <strong>How it works</strong
        ><button class="plain" @click="help?.close()" aria-label="Close"><X /></button>
      </div>
      <p>
        Sign in as the channel owner. Select clips from your own channel, choose landscape, portrait
        or both, and review the available videos.
      </p>
      <p>
        Save each video as a separate file. After the downloads finish, check the folder locally and
        retry any missing files.
      </p>
      <p>
        This prototype simulates Twitch sign-in and downloads with sample clips. It never connects
        to your account or reads your folders.
      </p>
    </dialog>
    <PrototypeSwitcher
      v-if="!preview"
      :stage="large && demoScreen === 'library' ? 'large' : demoScreen"
      :loading="loading"
      @scene="chooseScenario"
      @reset="jump('welcome')"
      @finish="finish"
    />
  </div>
</template>
