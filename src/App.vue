<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import {
  ArrowRight,
  ArrowLeft,
  Download,
  FolderCheck,
  Film,
  LogOut,
  Search,
  RotateCw,
  ShieldCheck,
  Copy,
  Check,
  Pause,
  Play,
  Square,
  FolderOpen,
} from '@lucide/vue'
import {
  connect,
  callback,
  redirect,
  delay,
  SessionExpired,
  type Twitch,
  type Clip,
} from './twitch'
import {
  lookup,
  receive,
  reconcile,
  fingerprint,
  Blocked,
  FetchFailure,
  type Job,
  type Format,
} from './files'

const client = ref<string>(import.meta.env.VITE_TWITCH_CLIENT_ID || '')
const login = ref(''),
  busy = ref(''),
  error = ref(''),
  note = ref(''),
  copied = ref(false)
const clips = ref<Clip[]>([]),
  incomplete = ref(false),
  selected = ref(new Set<string>())
const search = ref(''),
  from = ref(''),
  to = ref(''),
  format = ref<Format | 'both'>('landscape')
const jobs = ref<Job[]>([]),
  paused = ref(false),
  started = ref(false),
  limit = ref(50)
const folderName = ref(''),
  checkInput = ref<HTMLInputElement>()
const picker = (
  window as Window & {
    showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>
  }
).showDirectoryPicker
let api: Twitch | undefined,
  folder: FileSystemDirectoryHandle | undefined,
  timer: number | undefined
let controller = new AbortController()
const used = new Set<string>()
let preparedAt = 0
const filtered = computed(() =>
  clips.value.filter((c) => {
    const time = Date.parse(c.created_at)
    return (
      (!from.value || time >= Date.parse(from.value + 'T00:00:00')) &&
      (!to.value || time <= Date.parse(to.value + 'T23:59:59.999')) &&
      c.title.toLowerCase().includes(search.value.toLowerCase())
    )
  }),
)
const all = computed(
  () => filtered.value.length > 0 && filtered.value.every((c) => selected.value.has(c.id)),
)
function toggleAll() {
  const remove = all.value
  for (const c of filtered.value) remove ? selected.value.delete(c.id) : selected.value.add(c.id)
}
function count(...statuses: string[]) {
  return jobs.value.filter((j) => statuses.includes(j.status)).length
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Operation failed.')
function reset() {
  controller.abort()
  clearInterval(timer)
  api = undefined
  folder = undefined
  folderName.value = ''
  login.value = ''
  clips.value = []
  selected.value.clear()
  jobs.value = []
  used.clear()
  note.value = error.value = busy.value = ''
  paused.value = false
}
async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
  error.value = note.value = ''
  busy.value = label
  controller = new AbortController()
  const signal = controller.signal
  try {
    await action(signal)
  } catch (e) {
    if (signal.aborted) return
    if (e instanceof SessionExpired) reset()
    error.value = message(e)
  } finally {
    if (!signal.aborted) busy.value = ''
  }
}
function refresh() {
  selected.value.clear()
  run('Loading…', load)
}
async function load(signal: AbortSignal) {
  const result = await api!.library(signal, (n) => (busy.value = 'Found ' + n + ' clips…'))
  clips.value = result.clips
  incomplete.value = result.incomplete
}
onMounted(() => {
  window.addEventListener('beforeunload', (event) => {
    if (busy.value === 'Exporting') {
      event.preventDefault()
      event.returnValue = true
    }
  })
  if (location.pathname === '/auth/callback')
    run('Connecting…', async (signal) => {
      api = await callback()
      const owner = await api.validate(signal)
      login.value = owner.login
      timer = window.setInterval(async () => {
        try {
          await api!.validate(AbortSignal.timeout(15000))
        } catch {
          reset()
          error.value = 'Session ended. Please reconnect.'
        }
      }, 3600000)
      await load(signal)
    })
})
async function copy() {
  try {
    await navigator.clipboard.writeText(redirect)
    copied.value = true
  } catch {
    error.value = 'Select and copy the callback URL manually.'
  }
}
function back() {
  jobs.value = []
  started.value = false
  paused.value = false
  error.value = note.value = ''
}
async function prepare() {
  await run('Checking availability…', async (signal) => {
    const chosen = clips.value.filter((c) => selected.value.has(c.id))
    const formats: Format[] = format.value === 'both' ? ['landscape', 'portrait'] : [format.value]
    const rows: Job[] = []
    preparedAt = Date.now()
    for (let i = 0; i < chosen.length; i += 10) {
      busy.value =
        'Checking clips ' + (i + 1) + '–' + Math.min(i + 10, chosen.length) + ' of ' + chosen.length
      const group = chosen.slice(i, i + 10)
      const links = await api!.links(group, signal)
      for (const clip of group)
        for (const f of formats) {
          const job: Job = { clip, format: f, status: 'Ready' }
          lookup(job, links)
          rows.push(job)
        }
    }
    jobs.value = rows
  })
}
async function chooseFolder() {
  try {
    folder = await picker!.call(window, { mode: 'readwrite' })
    folderName.value = folder.name
  } catch (e) {
    if ((e as Error).name !== 'AbortError') error.value = message(e)
  }
}
function stop() {
  controller.abort()
  for (const job of jobs.value)
    if (['Receiving', 'Ready'].includes(job.status)) job.status = 'Canceled'
  paused.value = false
  busy.value = ''
}
function start(rows: Job[]) {
  started.value = true
  run('Exporting', async (signal) => {
    for (const job of rows) {
      signal.throwIfAborted()
      job.status = 'Ready'
      while (paused.value) await delay(200, signal)
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          if (attempt || !job.url || Date.now() - preparedAt > 240000) {
            lookup(job, await api!.links([job.clip], signal))
            if (!job.url) break
          }
          await receive(job, folder, used, signal)
          break
        } catch (e) {
          signal.throwIfAborted()
          if (e instanceof SessionExpired) throw e
          if (
            !attempt &&
            (e instanceof FetchFailure || e instanceof Blocked || e instanceof TypeError)
          ) {
            await delay(1000, signal)
            continue
          }
          job.status = 'Failed'
          job.detail = message(e)
          if (e instanceof Blocked) {
            paused.value = false
            error.value =
              'Media access failed twice. Queue stopped. Try the direct link to distinguish browser access from an unavailable file.'
            return
          }
          break
        }
      }
      if (!folder) await delay(500, signal)
    }
    paused.value = false
  })
}
function verify(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (!files.length) return
  run('Verifying…', async () => {
    await reconcile(jobs.value, files)
    note.value = 'Compared local files against received videos by size and SHA-256.'
  })
}
async function compare(event: Event, job: Job) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file)
    await run('Comparing…', async () => {
      note.value =
        job.clip.title +
        ' (' +
        job.format +
        ') — ' +
        ((await fingerprint(file)) === job.hash
          ? 'Identical to the selected file.'
          : 'Files differ. Check the encoding and format.')
    })
}
</script>

<template>
  <header>
    <div class="wrap flex items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <span class="logo"><Film :size="21" /></span><strong>Channel Clips Exporter</strong>
      </div>
      <button v-if="login" :disabled="!!busy" @click="reset">
        <LogOut /> {{ login }} · End session
      </button>
      <span v-else class="badge">Local test</span>
    </div>
  </header>
  <main class="wrap">
    <section v-if="!login" class="intro">
      <div class="mb-6 accent flex gap-2 items-center">
        <span class="dot"></span> TWITCH / LOCAL EXPORT
      </div>
      <h1>Export your<br />channel clips<span>.</span></h1>
      <p class="lead">
        Choose a time range, download multiple clips and check which files made it to your device.
      </p>
      <form class="card" @submit.prevent="run('Connecting…', () => connect(client))">
        <label for="client">Twitch Client ID</label>
        <input
          id="client"
          v-model.trim="client"
          required
          placeholder="Paste the public ID from Manage"
          autocomplete="off"
          spellcheck="false"
        />
        <button class="primary w-full" :disabled="!!busy || !client">
          Connect with Twitch <ArrowRight />
        </button>
        <p class="flex gap-2">
          <ShieldCheck class="shrink-0" />Twitch requires permission to manage clips, including
          creating clips from VODs. This tool only reads your channel and requests downloads you
          choose.
        </p>
      </form>
      <details :open="!client">
        <summary>Developer console settings</summary>
        <p>
          Register a Public client and add this exact OAuth redirect URL. Leave out any client
          secret.
        </p>
        <button class="mt-2" @click="copy">
          <Check v-if="copied" /><Copy v-else />{{ redirect }}
        </button>
      </details>
    </section>
    <template v-else-if="!jobs.length">
      <div class="accent">YOUR CHANNEL / {{ login }}</div>
      <h2>
        Clip library <small>{{ clips.length }}</small>
      </h2>
      <p v-if="incomplete" class="warn">
        Some time ranges reached the API limit. Your list may be incomplete.
      </p>
      <div class="actions">
        <label class="grow"
          >Search titles<input type="search" v-model="search" placeholder="Find a clip"
        /></label>
        <label>From<input type="date" v-model="from" /></label
        ><label>Through<input type="date" v-model="to" /></label>
        <button :disabled="!!busy" @click="refresh">
          <RotateCw />Refresh
        </button>
      </div>
      <div class="actions bar">
        <strong>{{ selected.size }} selected · {{ filtered.length }} matching</strong>
        <button @click="selected.clear()" :disabled="!!busy">Clear</button>
        <select aria-label="Format" v-model="format" :disabled="!!busy">
          <option value="landscape">Landscape</option>
          <option value="portrait">Portrait</option>
          <option value="both">Both formats</option>
        </select>
        <button class="primary" :disabled="!!busy || !selected.size" @click="prepare">
          Review export <ArrowRight />
        </button>
      </div>
      <div class="list">
        <label class="row"
          ><input type="checkbox" :checked="all" @change="toggleAll" :disabled="!!busy" />Select all
          matching</label
        >
        <label v-for="c in filtered.slice(0, limit)" :key="c.id" class="row">
          <input type="checkbox" v-model="selected" :value="c.id" :disabled="!!busy" />
          <img :src="c.thumbnail_url" alt="" loading="lazy" width="100" />
          <div class="grow">
            <strong>{{ c.title }}</strong>
            <p>{{ c.creator_name }} · {{ c.duration }}s · {{ c.view_count }} views</p>
          </div>
          <span>{{ new Date(c.created_at).toLocaleDateString() }}</span>
        </label>
        <button class="m-4" v-if="filtered.length > limit" @click="limit += 50">
          Show more clips
        </button>
        <p v-if="!filtered.length && !busy" class="p-5">No clips found.</p>
      </div>
    </template>
    <template v-else>
      <button @click="back" :disabled="!!busy"><ArrowLeft />Library</button>
      <h2>{{ started ? 'Export results' : 'Review export' }}</h2>
      <div class="card">
        <strong
          >{{ selected.size }} clips · {{ count('Ready') }} ready ·
          {{ count('Unavailable') }} unavailable · {{ count('Failed', 'Missing') }} failed or
          missing</strong
        >
        <p v-if="started">
          {{ count('Requested') }} requested · {{ count('Saved') }} saved ·
          {{ count('Verified') }} verified · {{ count('Canceled') }} canceled
        </p>
        <section class="destination" aria-label="Download destination">
          <h3><FolderOpen :size="18" /> Download destination</h3>
          <template v-if="picker">
            <p v-if="folderName">Selected folder · <strong>{{ folderName }}</strong></p>
            <p v-else-if="!started">
              Choose one folder for the entire export or use your browser’s download settings.
            </p>
            <p v-else>Your browser handles these downloads.</p>
            <button v-if="!started" @click="chooseFolder">
              {{ folderName ? 'Change folder' : 'Choose folder' }}
            </button>
          </template>
          <template v-else>
            <p>
              Your browser controls where files are saved. Each video downloads separately.
            </p>
            <details>
              <summary>How to temporarily change your download folder</summary>
              <ol>
                <li>Open your browser’s settings in another tab and search for <strong>Downloads</strong>.</li>
                <li>
                  Note your current folder and settings. Select an empty folder for this export.
                  In Firefox, click <strong>Browse…</strong> next to <strong>Save files to</strong>.
                </li>
                <li>
                  To avoid a prompt for every video, turn off <strong>Always ask you where to save files</strong>
                  if it’s enabled. This affects all downloads in this browser.
                </li>
                <li>Return here and start the export. Restore your previous settings after all downloads finish.</li>
              </ol>
            </details>
            <p v-if="started">If you changed your download settings, restore them after the last file finishes.</p>
          </template>
        </section>
        <p>Keep this tab open until the export finishes.<template v-if="!folderName">
          Allow multiple downloads if prompted.
        </template></p>
        <p v-if="count('Requested')">
          “Requested” means the browser received a save request. Verify the folder after downloads finish.
        </p>
        <div class="actions">
          <button
            v-if="count('Ready') && !busy"
            class="primary"
            @click="start(jobs.filter((j) => j.status === 'Ready'))"
          >
            <Download />Download {{ count('Ready') }} files
          </button>
          <button v-if="busy === 'Exporting'" @click="paused = !paused">
            <Play v-if="paused" /><Pause v-else />{{ paused ? 'Resume' : 'Pause queue' }}
          </button>
          <button v-if="busy === 'Exporting'" @click="stop"><Square />Cancel</button>
          <button
            v-if="!busy && count('Failed', 'Missing', 'Canceled')"
            @click="start(jobs.filter((j) => ['Failed', 'Missing', 'Canceled'].includes(j.status)))"
          >
            <RotateCw />Retry unfinished
          </button>
          <button
            v-if="!busy && count('Requested', 'Saved', 'Missing', 'Verified')"
            @click="checkInput?.click()"
          >
            <FolderCheck />Verify folder
          </button>
          <input ref="checkInput" hidden type="file" webkitdirectory multiple @change="verify" />
        </div>
        <p v-if="started">
          Folder checks and dashboard file comparisons run locally. No files are uploaded.
        </p>
      </div>
      <div class="list">
        <div class="row" v-for="j in jobs" :key="j.clip.id + j.format">
          <div class="grow">
            <strong>{{ j.clip.title }}</strong> · {{ j.format }}
            <p v-if="j.detail">{{ j.detail }}</p>
            <p v-if="j.bytes">{{ (j.bytes / 1048576).toFixed(2) }} MiB · {{ j.media }}</p>
            <p v-if="j.filename">{{ j.filename }}</p>
            <a v-if="j.status === 'Failed' && j.url" :href="j.url" target="_blank" rel="noreferrer"
              >Open Twitch file</a
            >
            <label v-if="j.hash && !busy" class="link"
              >Compare dashboard file<input type="file" hidden @change="compare($event, j)"
            /></label>
          </div>
          <span :class="{ warn: ['Missing', 'Failed'].includes(j.status) }">{{ j.status }}</span>
          <button
            v-if="!busy && ['Missing', 'Failed', 'Canceled'].includes(j.status)"
            @click="start([j])"
          >
            Retry
          </button>
        </div>
      </div>
    </template>
    <div v-if="busy || error || note" role="status" class="notice" :class="{ warn: error }">
      {{ error || busy || note }}
    </div>
    <footer>Independent local proof of concept · No account data stored after this session</footer>
  </main>
</template>
