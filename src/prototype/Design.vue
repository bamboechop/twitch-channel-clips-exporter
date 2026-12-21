<script setup lang="ts">
// Compare inline, illustrated and step-by-step states at /?variant=A|B|C&step=offline.
import { ref, computed, watch } from 'vue'
import {
  ArrowRight,
  ArrowUpRight,
  LogOut,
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
import PrototypeSwitcher from './PrototypeSwitcher.vue'
import StatePreview from './StatePreview.vue'
import { isState, states, useStates } from './states'
import { clips, steps, type Clip } from './fixtures'
import './prototype.css'
import './export.css'
import './landing.css'
import './states.css'
document.title = 'Channel Clips Exporter · UI prototype'

const mode = ref(2),
  focus = ref(0),
  query = ref(''),
  date = ref(''),
  game = ref(''),
  minimum = ref(0),
  only = ref(false),
  sort = ref('Newest'),
  from = ref(''),
  to = ref('')
const formats = ['Landscape', 'Portrait', 'Both formats']
const current = computed(() => clips[focus.value])
const chosen = ref(new Set(clips.map((c) => c.id)))
const selection = computed(() => clips.filter((c) => chosen.value.has(c.id)))
const n = computed(() => chosen.value.size)

const f = createFlow(selection, mode, () => jump('verifying', true))
const welcome = ref(['welcome', null].includes(new URLSearchParams(location.search).get('step')))
const screen = computed(() => (welcome.value ? -1 : f.page))
const noun = computed(() => qty(n.value, 'clip'))
const { state, variant, current: demoScreen, loading, jump, finish } = useStates(screen, navigate)
const signedOut = computed(() =>
  state.value ? states[state.value].area === 'Sign in' : welcome.value,
)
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
const shown = computed(() => filtered.value.filter((c) => chosen.value.has(c.id)).length)

const filters = ref(false)
const modal = ref<HTMLDialogElement>(),
  help = ref<HTMLDialogElement>()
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
  if (list.length && !list.some((c) => c.id === focus.value)) focus.value = list[0].id
})
function open(c: Clip) {
  focus.value = c.id
  modal.value?.showModal()
}

function navigate(key: string) {
  if (key === 'welcome') return reset()
  welcome.value = false
  if (key === 'retry') return f.go(2, true)
  const page = steps.indexOf(key)
  if (page && !f.total) {
    chosen.value = new Set(clips.map((c) => c.id))
    mode.value = 2
  }
  f.go(page)
}
function chooseScenario(key: string) {
  if (state.value === 'nomatch') resetFilters()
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
function recover(key: string, primary: boolean) {
  if (state.value === 'portrait' && primary) mode.value = 0
  if (state.value === 'folder') f.folder = primary
  if (key === 'connecting') reset()
  jump(key, true)
}
function reset() {
  welcome.value = true
  resetFilters()
  chosen.value = new Set(clips.map((c) => c.id))
  mode.value = 2
  focus.value = 0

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

    <StatePreview
      v-if="state && state !== 'nomatch'"
      :scenario="state"
      :variant="variant"
      :f="f"
      @go="recover"
    />
    <LandingPage v-else-if="welcome" @connect="jump('connecting', true)" />
    <main v-else-if="!f.page" class="container">
      <div class="pageTitle library-title">
        <h1>
          Clip library <span>{{ clips.length }}</span>
        </h1>
        <button class="plain" :class="{ highlight: only }" @click="only = !only">
          <Layers />{{ only ? 'Show all clips' : 'Selected only' }} <b>{{ n }}</b>
        </button>
      </div>
      <LibraryTable>
        <template #controls>
          <div class="toolbar">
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
          <div v-if="filtered.length" class="bulk">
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
          <StatePreview
            v-if="!filtered.length"
            scenario="nomatch"
            :variant="variant"
            :f="f"
            @go="resetFilters"
          />
          <div v-else class="gridrow labels">
            <span></span><span>Clip</span><span>Game</span><span>Views</span><span>Created</span>
          </div>
          <div
            v-for="c in filtered"
            :key="c.id"
            class="gridrow item"
            :class="{ selected: chosen.has(c.id) }"
          >
            <input
              type="checkbox"
              :aria-label="'Select ' + c.title"
              :checked="chosen.has(c.id)"
              @change="toggle(c.id)"
            />
            <button class="clip plain" @click="open(c)">
              <Scene :clip="c" /><span class="caption"
                ><strong>{{ c.title }}</strong
                ><span>by {{ c.creator }}</span></span
              >
            </button>
            <span>{{ c.game }}</span
            ><span>{{ c.views.toLocaleString('en-US') }}</span
            ><span>{{ c.day }}</span>
          </div>
        </template>

        <template #selection>
          <div class="summary">
            <div class="summarytop">
              <strong>Your export</strong><span>{{ noun }}</span>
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
                Landscape <b>{{ f.wide }}</b>
              </div>
              <div v-if="mode !== 0">
                Portrait <b>{{ f.tall }}</b>
              </div>
              <div>
                Total videos <strong>{{ f.total }}</strong>
              </div>
            </div>
            <p v-if="f.absent" class="hint">
              {{ qty(f.absent, 'clip') }} {{ f.absent === 1 ? 'has' : 'have' }} no portrait version.
            </p>
            <p v-if="!n" class="hint">Select clips to review your export.</p>
            <button
              class="primary"
              :disabled="!n"
              @click="jump(f.total ? 'preparing' : 'portrait', !!f.total)"
            >
              Review export <ArrowRight />
            </button>
          </div>
        </template>
      </LibraryTable>
    </main>
    <div v-else class="export-view" :class="{ issue: f.page === 4, success: f.page === 5 }">
      <GuideView :f="f" />
    </div>
    <dialog ref="modal">
      <div class="line">
        <strong>Clip preview</strong
        ><button class="plain" @click="modal?.close()" aria-label="Close"><X /></button>
      </div>
      <Scene :clip="current" />
      <h2>{{ current.title }}</h2>
      <p>{{ current.day }} · {{ current.game }} · {{ current.views }} views</p>
      <div class="line">
        <p>Sample still · No playback</p>
        <button class="primary" @click="toggle(current.id)">
          {{ chosen.has(current.id) ? 'Deselect clip' : 'Select clip' }}
        </button>
      </div>
    </dialog>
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
      :stage="demoScreen"
      :variant="variant"
      :loading="loading"
      @scene="chooseScenario"
      @reset="jump('welcome')"
      @layout="variant = $event"
      @finish="finish"
    />
  </div>
</template>
