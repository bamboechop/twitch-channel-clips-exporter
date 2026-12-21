<script setup lang="ts">
// Which layout makes bulk selection and recovery easiest? Three dev-only variants at /?variant=A|B|C.
import { ref, computed, watch, onUnmounted } from 'vue'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Files,
  FolderCheck,
  Layers,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Smartphone,
  Square,
  TriangleAlert,
  X,
} from '@lucide/vue'
import VariantA from './VariantA.vue'
import VariantB from './VariantB.vue'
import VariantC from './VariantC.vue'
import Scene from './Scene.vue'
import PrototypeSwitcher from './PrototypeSwitcher.vue'
import { clips, type Clip } from './fixtures'
import './prototype.css'
document.title = 'Channel Clips Exporter · UI prototype'
const variant = ref(
  Math.max(0, 'ABC'.indexOf(new URLSearchParams(location.search).get('variant') || 'A')),
)
const stage = ref(0),
  mode = ref(2),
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
const wide = computed(() => (mode.value === 1 ? 0 : n.value))
const tall = computed(() =>
  mode.value === 0 ? 0 : selection.value.filter((c) => c.portrait).length,
)
const absent = computed(() => (mode.value === 0 ? 0 : n.value - tall.value))
const total = computed(() => wide.value + tall.value)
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
const filters = ref(false),
  missingOnly = ref(false),
  showDetails = ref(false),
  paused = ref(false),
  done = ref(0),
  verifying = ref(false),
  retry = ref(false)
const modal = ref<HTMLDialogElement>(),
  help = ref<HTMLDialogElement>()
const all = computed(() => !!filtered.value.length && shown.value === filtered.value.length)
const possible = computed(() =>
  selection.value.flatMap((c) => [
    ...(wide.value ? [c.id * 2] : []),
    ...(mode.value !== 0 && c.portrait ? [c.id * 2 + 1] : []),
  ]),
)
const missing = computed(() =>
  [...new Set([17, 19, 20, ...possible.value].filter((key) => possible.value.includes(key)))].slice(
    0,
    3,
  ),
)
const rows = computed(() =>
  selection.value.filter(
    (c) => !missingOnly.value || missing.value.some((id) => Math.floor(id / 2) === c.id),
  ),
)
const qty = (num: number, label = 'file') => num + ' ' + label + (num === 1 ? '' : 's')
const noun = computed(() => qty(n.value, 'clip'))
const headings = computed(() => [
  'Clip library',
  'Review export',
  paused.value ? 'Export paused' : 'Downloading clips',
  'Check your downloads',
  qty(missing.value.length) + ' missing',
  'Export complete',
])
const columnNames = ['Landscape', 'Portrait']
const transferCount = computed(() => (retry.value ? missing.value.length : total.value))
const issueCount = computed(() => missing.value.length)
let timer: number
function clearSelection() {
  chosen.value.clear()
  only.value = false
}
function scrollTop() {
  window.scrollTo(0, 0)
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
  if (list.length && !list.some((c) => c.id === focus.value)) focus.value = list[0].id
})
function open(c: Clip) {
  focus.value = c.id
  modal.value?.showModal()
}
function move(by: number) {
  const list = filtered.value
  focus.value = list[(list.indexOf(current.value) + by + list.length) % list.length]?.id ?? 0
}
function change(page: number, repeat = false) {
  clearInterval(timer)
  stage.value = page
  showDetails.value = page !== 5
  missingOnly.value = page === 4
  paused.value = verifying.value = false
  retry.value = repeat
  done.value = 0
  window.scrollTo(0, 0)
  if (page === 2)
    timer = window.setInterval(
      () => {
        if (!paused.value && ++done.value >= transferCount.value) change(3, repeat)
      },
      repeat ? 560 : Math.max(170, 1700 / transferCount.value),
    )
}
function demo(page: number) {
  if (page !== 0 && (!total.value || page === 4)) {
    chosen.value = new Set(clips.map((c) => c.id))
    mode.value = 2
  }
  change(page)
}
function reset() {
  resetFilters()
  chosen.value = new Set(clips.map((c) => c.id))
  mode.value = 2
  focus.value = 0
  change(0)
}
function verify() {
  verifying.value = true
  timer = window.setTimeout(() => change(5), 850)
}
onUnmounted(() => clearInterval(timer))
function status(c: Clip, k: number) {
  if (k === 1 && !c.portrait) return 'No portrait'
  const id = c.id * 2 + k
  const index = (retry.value ? missing.value : possible.value).indexOf(id)
  if (stage.value === 4) return missing.value.includes(id) ? 'Missing' : 'Verified'
  if (stage.value === 5 || index === -1) return 'Verified'
  if (stage.value === 1) return 'Ready'
  if (stage.value === 3 || index < done.value) return 'Sent'
  return index === done.value ? (paused.value ? 'Paused' : 'Downloading') : 'Queued'
}
</script>
<template>
  <div class="proto" :class="'layout' + variant">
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
        <div class="account">
          <button class="plain" @click="help?.showModal()">How it works</button><i></i
          ><b class="avatar">B</b><strong>bamboechop</strong>
        </div>
      </div>
    </header>
    <main class="container">
      <button class="back plain" v-if="stage" @click="change(0)"><ArrowLeft /> Clip library</button>
      <div class="pageTitle" :class="{ 'library-title': !stage }">
        <h1>
          {{ headings[stage] }} <span v-if="!stage">{{ clips.length }}</span>
        </h1>
        <button v-if="!stage" class="plain" :class="{ highlight: only }" @click="only = !only">
          <Layers />{{ only ? 'Show all clips' : 'Selected only' }} <b>{{ n }}</b>
        </button>
      </div>
      <component v-if="stage === 0" :is="[VariantA, VariantB, VariantC][variant]">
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
          <div class="bulk">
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
          <div class="gridrow labels">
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
        <template #cards>
          <article v-for="c in filtered" :key="c.id" :class="{ selected: chosen.has(c.id) }">
            <button class="plain" @click="open(c)" :aria-label="'Inspect ' + c.title">
              <Scene :clip="c" />
            </button>
            <input
              type="checkbox"
              :aria-label="'Select ' + c.title"
              :checked="chosen.has(c.id)"
              @change="toggle(c.id)"
            />
            <div class="caption" @click="toggle(c.id)">
              <strong>{{ c.title }}</strong
              ><span>{{ c.game }} · {{ c.day }}</span>
            </div>
          </article>
        </template>
        <template #playlist>
          <div
            v-for="c in filtered"
            :key="c.id"
            class="item line"
            :class="{ active: focus === c.id }"
          >
            <input
              type="checkbox"
              :aria-label="'Select ' + c.title"
              :checked="chosen.has(c.id)"
              @change="toggle(c.id)"
            />
            <button class="clip plain" @click="focus = c.id">
              <Scene :clip="c" /><span class="caption"
                ><strong>{{ c.title }}</strong
                ><span>{{ c.day }} · {{ c.views }} views</span></span
              >
            </button>
          </div>
        </template>
        <template #player>
          <div class="player" v-if="filtered.length">
            <Scene :clip="current" />
            <div class="line">
              <div class="caption">
                <strong>{{ current.title }}</strong
                ><span>{{ current.game }} · by {{ current.creator }} · {{ current.day }}</span>
              </div>
              <button @click="move(-1)" aria-label="Previous clip"><ChevronLeft /></button
              ><button @click="move(1)" aria-label="Next clip"><ChevronRight /></button>
            </div>
            <button class="plain" @click="toggle(current.id)">
              {{ chosen.has(current.id) ? 'Remove from selection' : 'Add to selection' }}
            </button>
          </div>
        </template>
        <template #selection>
          <div class="summary">
            <div class="summarytop">
              <strong>{{ variant === 0 ? 'Your export' : n + ' selected' }}</strong
              ><span v-if="variant === 0">{{ noun }}</span>
            </div>
            <p v-if="n > shown" class="hint">{{ n - shown }} outside current filters</p>
            <div class="seg" aria-label="Export format">
              <button
                v-for="(label, i) in formats"
                :key="label"
                :aria-pressed="mode === i"
                @click="mode = i"
              >
                <component :is="[Monitor, Smartphone, Layers][i]" />{{
                  variant ? label.split(' ')[0] : label
                }}
                <Check v-if="mode === i && variant === 0" />
              </button>
            </div>
            <div v-if="variant === 0" class="numbers">
              <div v-if="mode !== 1">
                Landscape <b>{{ wide }}</b>
              </div>
              <div v-if="mode !== 0">
                Portrait <b>{{ tall }}</b>
              </div>
              <div>
                Total videos <strong>{{ total }}</strong>
              </div>
            </div>
            <p v-if="!variant && absent" class="hint">
              {{ qty(absent, 'clip') }} {{ absent === 1 ? 'has' : 'have' }} no portrait version.
            </p>
            <button class="primary" :disabled="!total" @click="change(1)">
              Review export <template v-if="variant">· {{ total }}</template
              ><ArrowRight />
            </button>
          </div>
        </template>
      </component>
      <div v-if="stage === 0 && !filtered.length" class="empty">
        No matching clips. <button @click="resetFilters">Clear filters</button>
      </div>

      <template v-if="stage">
        <section class="summaryBox" :class="{ success: stage === 5, issue: stage === 4 }">
          <div class="summaryText">
            <div class="largeIcon">
              <component
                :is="[Files, Files, Download, FolderCheck, TriangleAlert, CheckCircle2][stage]"
              />
            </div>
            <div>
              <h2 v-if="stage === 1">{{ qty(total, 'video') }} from {{ noun }}</h2>
              <h2 v-else-if="stage === 2">
                {{ done }} of {{ transferCount }} {{ retry ? 'retries' : 'downloads' }} sent to your
                browser
              </h2>
              <h2 v-else-if="stage === 3">{{ qty(transferCount) }} sent to your browser</h2>
              <h2 v-else-if="stage === 4">
                {{ total - issueCount }} of {{ total }} files verified
              </h2>
              <h2 v-else>{{ total }} of {{ total }} files verified</h2>
              <p>
                {{ wide }} landscape <span>·</span> {{ tall }} portrait <span v-if="absent">·</span>
                {{ absent ? qty(absent, 'clip') + ' without a portrait version' : '' }}
              </p>
            </div>
          </div>
          <div class="meter" v-if="stage !== 1">
            <div
              :style="{
                width:
                  (stage === 2
                    ? done / transferCount
                    : stage === 4
                      ? (total - issueCount) / total
                      : 1) *
                    100 +
                  '%',
              }"
            ></div>
          </div>
          <div class="foot">
            <div v-if="stage === 1">
              <strong>Save to your browser’s download folder</strong>
              <p>Each video downloads separately. Use an empty folder for this batch.</p>
              <details>
                <summary>How to change folders in Firefox</summary>
                <p>
                  In Settings, search for Downloads. Note your current folder and choose Browse next
                  to Save files to. Restore your settings when finished.
                </p>
              </details>
            </div>
            <p v-if="stage === 2">Keep this tab open. Allow multiple downloads if prompted.</p>
            <p v-if="stage === 3">
              Once your downloads finish, check the folder for missing files. Videos stay on your
              device.
            </p>
            <p v-if="stage === 4">Only the missing videos will be downloaded again.</p>
            <p v-if="stage === 5">Every available video matched the copy in your folder.</p>
            <button v-if="stage === 1" class="primary" @click="change(2)">
              <Download />Download {{ qty(total) }}
            </button>
            <div class="line" v-if="stage === 2">
              <button @click="paused = !paused">
                <component :is="paused ? Play : Pause" />{{ paused ? 'Resume' : 'Pause' }}</button
              ><button @click="change(1)"><Square />Cancel</button>
            </div>
            <button v-if="stage === 3" class="primary" @click="verify" :disabled="verifying">
              <FolderCheck />{{ verifying ? 'Checking…' : 'Verify folder' }}
            </button>
            <button v-if="stage === 4" class="primary" @click="change(2, true)">
              <RotateCcw />Retry {{ issueCount }} missing
            </button>
            <button v-if="stage === 5" class="primary" @click="change(0)">
              Back to library<ArrowRight />
            </button>
          </div>
        </section>
        <div class="line sub">
          <button v-if="stage === 5" class="plain" :aria-expanded="showDetails"
            aria-controls="clip-details" @click="showDetails = !showDetails">
            {{ showDetails ? 'Hide details' : 'View details for ' + noun }}
            <ChevronDown :style="{ transform: showDetails ? 'rotate(180deg)' : 'none' }" />
          </button>
          <h3 v-else>{{ stage === 4 && missingOnly ? 'Missing files' : 'Selected clips' }}</h3>
          <button v-if="stage === 4" class="plain" @click="missingOnly = !missingOnly">
            {{ missingOnly ? 'Show all' : 'Show missing only' }}
          </button>
        </div>
        <div v-show="showDetails" id="clip-details" class="sheet">
          <div class="result labels">
            <span>Clip</span><span v-for="name in columnNames" :key="name">{{ name }}</span>
          </div>
          <div v-for="c in rows" :key="c.id" class="result item">
            <div class="clip">
              <Scene :clip="c" /><span class="caption"
                ><strong>{{ c.title }}</strong
                ><span>{{ c.day }}</span></span
              >
            </div>
            <span
              v-for="(label, k) in columnNames"
              :key="label"
              class="status"
              :class="mode === 1 - k ? 'off' : status(c, k)"
              ><template v-if="mode === 1 - k">—</template
              ><template v-else
                ><Check v-if="['Ready', 'Verified'].includes(status(c, k))" />{{
                  status(c, k)
                }}</template
              ></span
            >
          </div>
        </div>
      </template>
    </main>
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
        <strong>About this prototype</strong
        ><button class="plain" @click="help?.close()" aria-label="Close"><X /></button>
      </div>
      <p>
        Compare the table, gallery and preview layouts with the arrow keys. Selection and filters
        carry over.
      </p>
      <p>
        This design uses sample data. Portrait counts are simulated. The live app will check
        availability when you review the export.
      </p>
      <p>
        Use the screen menu below to try the missing-file recovery flow. No real clips are
        downloaded and no folders are read.
      </p>
    </dialog>
    <PrototypeSwitcher
      :variant="variant"
      :stage="stage"
      @layout="
        (v) => {
          variant = v
          scrollTop()
        }
      "
      @scene="demo"
      @reset="reset"
    />
  </div>
</template>
