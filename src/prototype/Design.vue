<script setup lang="ts">
// Compare clip previews at /?variant=A|B|C&step=preview. Only sample data is used.
import { ref, computed, watch } from 'vue'
import {
  ArrowRight,
  ArrowUpRight,
  LogOut,
  LoaderCircle,
  TriangleAlert,
  RotateCcw,
  ArrowUpDown,
  CalendarDays,
  Check,
  ChevronDown,
  Layers,
  Monitor,
  Search,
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
import { clips, steps, type Clip } from './fixtures'
import './prototype.css'
import './export.css'
import './landing.css'
import './states.css'
import './preview.css'
document.title = 'Channel Clips Exporter · UI prototype'

const mode = ref(2),
  query = ref(''),
  date = ref(''),
  game = ref(''),
  minimum = ref(0),
  only = ref(false),
  sort = ref('Newest'),
  from = ref(''),
  to = ref('')
const formats = ['Landscape', 'Portrait', 'Both formats']
const chosen = ref(new Set(clips.map((c) => c.id)))
const selection = computed(() => clips.filter((c) => chosen.value.has(c.id)))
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
const filtered = computed(() =>
  clips
    .filter(
      (c) =>
        (!only.value || chosen.value.has(c.id)) &&
        (!date.value ||
          (date.value === 'Custom' &&
            (!from.value || c.date >= from.value) &&
            (!to.value || c.date <= to.value)) ||
          c.date.startsWith(date.value)) &&
        (!game.value || c.game === game.value) &&
        c.views >= minimum.value &&
        [c.title, c.creator, c.game].join(' ').toLowerCase().includes(query.value.toLowerCase()),
    )
    .sort((a, b) =>
      sort.value === 'Most views'
        ? b.views - a.views
        : sort.value === 'Oldest'
          ? b.id - a.id
          : a.id - b.id,
    ),
)
const visibleRows = computed(() => {
  if (!pendingLibrary.value) return filtered.value
  return state.value === 'partial' || keepLoaded.value ? clips.slice(0, 8) : []
})
function retryLibrary() {
  keepLoaded.value = true
  jump('loading', true)
}
const shown = computed(() => filtered.value.filter((c) => chosen.value.has(c.id)).length)

const filters = ref(false)
const help = ref<HTMLDialogElement>()
const preview = ref<{ rows: Clip[]; start: number }>()
const all = computed(() => !!filtered.value.length && shown.value === filtered.value.length)
function clearSelection() {
  chosen.value.clear()
  only.value = false
}
function toggle(id: number) {
  if (chosen.value.has(id)) chosen.value.delete(id)
  else chosen.value.add(id)
}
function bulk() {
  const remove = all.value
  for (const c of filtered.value) remove ? chosen.value.delete(c.id) : chosen.value.add(c.id)
}
function resetFilters() {
  only.value = false
  query.value = game.value = from.value = to.value = date.value = ''
  minimum.value = 0
  sort.value = 'Newest'
  filters.value = false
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
    chosen.value = new Set(clips.map((c) => c.id))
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
  keepLoaded.value = false
  if (state.value === 'nomatch' || ['loading', 'partial'].includes(key)) resetFilters()
  if (isState(key)) {
    f.go(0)
    if (key === 'nomatch') {
      welcome.value = false
      resetFilters()
      query.value = 'Minecraft'
    } else if (['portrait', 'interrupted', 'empty'].includes(key) || !f.total) {
      resetFilters()
      chosen.value = new Set(clips.map((c) => c.id))
      mode.value = 2
    }
    if (key === 'portrait') {
      chosen.value = new Set(clips.filter((c) => !c.portrait).map((c) => c.id))
      mode.value = 1
    }
  }
  jump(key)
}
if (state.value) chooseScenario(state.value)
const params = new URLSearchParams(location.search)
if (params.get('step') === 'preview') open(clips[Number(params.get('clip'))] ?? clips[0])
function recover(key: string, primary: boolean) {
  if (state.value === 'portrait' && primary) mode.value = 0
  if (state.value === 'folder') f.folder = primary
  if (key === 'connecting') reset()
  jump(key, true)
}
function reset() {
  keepLoaded.value = false
  welcome.value = true
  resetFilters()
  chosen.value = new Set(clips.map((c) => c.id))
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
    <main v-else-if="!f.page" class="container" :class="{ 'library-pending': pendingLibrary }">
      <div class="pageTitle library-title">
        <h1>
          Clip library <span v-if="pendingLibrary" class="ghost" aria-hidden="true"></span
          ><span v-else>{{ clips.length }}</span>
        </h1>
        <button
          :disabled="pendingLibrary"
          class="plain"
          :class="{ highlight: only }"
          @click="only = !only"
        >
          <Layers />{{ only ? 'Show all clips' : 'Selected only' }}
          <b v-if="pendingLibrary" class="ghost" aria-hidden="true"></b><b v-else>{{ n }}</b>
        </button>
      </div>
      <LibraryTable>
        <template #controls>
          <div class="toolbar" :inert="pendingLibrary">
            <label class="find"
              ><Search /><input
                v-model="query"
                type="search"
                placeholder="Search clips, games or creators"
                aria-label="Search clips"
            /></label>
            <label class="select"
              ><CalendarDays /><select v-model="date" aria-label="Date range">
                <option value="">All time</option>
                <option v-for="y in [2026, 2025, 2024, 2023, 2022]" :key="y">{{ y }}</option>
                <option>Custom</option></select
              ><ChevronDown
            /></label>
            <button
              :class="{ highlight: filters || game || minimum }"
              @click="filters = !filters"
              :aria-expanded="filters"
            >
              <SlidersHorizontal />Filters
            </button>
          </div>
          <div v-if="filters || date === 'Custom'" class="filters">
            <template v-if="date === 'Custom'"
              ><label>From <input type="date" v-model="from" /></label
              ><label>Through <input type="date" v-model="to" /></label
            ></template>
            <template v-if="filters"
              ><label
                >Game<select v-model="game">
                  <option value="">All games</option>
                  <option v-for="g in new Set(clips.map((c) => c.game))" :key="g">{{ g }}</option>
                </select></label
              >
              <label>Minimum views<input type="number" min="0" v-model="minimum" /></label
            ></template>
            <button class="plain" @click="resetFilters">Reset</button>
          </div>
        </template>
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
          <div v-else-if="filtered.length" class="bulk">
            <label
              ><input
                type="checkbox"
                :checked="all"
                :indeterminate="!!shown && !all"
                @change="bulk"
                :disabled="!filtered.length"
              />
              {{ all ? 'All' : 'Select all' }} {{ filtered.length }}
              {{ query || only || date || game || minimum ? 'matching' : 'clips'
              }}{{ all ? ' selected' : '' }}</label
            >
            <button class="plain" v-if="n" @click="clearSelection">Clear all</button>
            <label class="sort"
              ><ArrowUpDown /><select v-model="sort" aria-label="Sort">
                <option>Newest</option>
                <option>Oldest</option>
                <option>Most views</option>
              </select></label
            >
          </div>
        </template>
        <template #table>
          <StateIllustrated v-if="!filtered.length" scenario="nomatch" @go="resetFilters" />
          <div v-else class="gridrow labels">
            <span></span><span>Clip</span><span>Game</span><span>Views</span><span>Created</span>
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
            <p v-if="n > shown" class="hint">{{ n - shown }} outside current filters</p>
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
      :stage="demoScreen"
      :loading="loading"
      @scene="chooseScenario"
      @reset="jump('welcome')"
      @finish="finish"
    />
  </div>
</template>
