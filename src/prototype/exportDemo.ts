import { computed, onUnmounted, reactive, ref, type Ref } from 'vue'
import { finishing } from './finishing'
import { steps, type Clip } from './fixtures'

// All operations stay in memory, including the destination and file checks.
export const qty = (n: number, label = 'file') => n + ' ' + label + (n === 1 ? '' : 's')
export const names = ['Landscape', 'Portrait']
export function createFlow(selection: Ref<Clip[]>, mode: Ref<number>, verify: () => void) {
  const ui = finishing()
  const stopped = ref(false)
  const page = ref(0)
  const folder = ref(false)
  const paused = ref(false)
  const retry = ref(false)
  const done = ref(0)
  const wide = computed(() => (mode.value === 1 ? 0 : selection.value.length))
  const tall = computed(() =>
    mode.value === 0 ? 0 : selection.value.filter((c) => c.portrait).length,
  )
  const absent = computed(() => (mode.value === 0 ? 0 : selection.value.length - tall.value))
  const total = computed(() => wide.value + tall.value)
  const files = computed(() =>
    selection.value.flatMap((clip) =>
      names.flatMap((format, k) =>
        mode.value === 1 - k || (k === 1 && !clip.portrait)
          ? []
          : [{ clip, format, key: clip.id * 2 + k }],
      ),
    ),
  )
  // Match the three files removed in the trial. Smaller selections use a subset.
  const missing = computed(() => {
    const sample = files.value.filter((f) => [17, 19, 20].includes(f.key))
    return sample.length ? sample : files.value.slice(0, 3)
  })
  const batch = computed(() => (retry.value ? missing.value : files.value))
  const active = computed(() => batch.value[done.value])
  const verified = computed(() =>
    page.value === 5
      ? total.value
      : page.value === 4 || retry.value
        ? total.value - missing.value.length
        : 0,
  )
  const progress = computed(() =>
    Math.round(
      100 *
        (page.value === 2
          ? done.value / batch.value.length
          : page.value === 4
            ? verified.value / total.value
            : 1),
    ),
  )
  const title = computed(
    () =>
      [
        'Clip library',
        'Review export',
        stopped.value
          ? 'Export canceled'
          : paused.value
            ? 'Export paused'
            : retry.value
              ? 'Retrying files'
              : 'Downloading clips',
        'Check your downloads',
        qty(missing.value.length) + ' missing',
        'Export complete',
      ][page.value],
  )
  const sent = computed(() => (folder.value ? 'Saved' : 'Sent'))
  const summary = computed(
    () =>
      [
        '',
        qty(total.value) + ' from ' + qty(selection.value.length, 'clip'),
        done.value +
          ' of ' +
          qty(batch.value.length) +
          (folder.value ? ' saved' : ' sent to your browser'),
        qty(batch.value.length) + (folder.value ? ' saved to Clips' : ' sent to your browser'),
        verified.value + ' of ' + qty(total.value) + ' verified',
        verified.value + ' of ' + qty(total.value) + ' verified',
      ][page.value],
  )
  const note = computed(
    () =>
      [
        '',
        '',
        stopped.value
          ? 'Continue with the remaining files while this tab is open. Files already ' +
            (folder.value ? 'saved' : 'sent to your browser') +
            ' will be skipped.'
          : paused.value
            ? 'Resume when you’re ready. Keep this tab open.'
            : folder.value
              ? 'Keep this tab open until all files are saved.'
              : 'Keep this tab open. Allow multiple downloads if prompted.',
        folder.value
          ? 'Compare the files in Clips with the videos received from Twitch.'
          : 'Wait for downloads to finish, then select the folder to check for missing files. Nothing is uploaded.',
        'Retry only the missing files. Verified copies will stay untouched.',
        folder.value
          ? 'All files in Clips match the downloaded videos.'
          : 'All files match. You can restore your download settings now.',
      ][page.value],
  )
  const order = computed(() => new Map(batch.value.map((file, i) => [file.key, i])))
  function status(c: Clip, k: number) {
    if (mode.value === 1 - k) return '—'
    if (k === 1 && !c.portrait) return 'No portrait'
    const key = c.id * 2 + k
    if (page.value === 4) return missing.value.some((f) => f.key === key) ? 'Missing' : 'Verified'
    const index = order.value.get(key)
    if (page.value === 5 || index === undefined) return 'Verified'
    if (page.value === 1) return 'Ready'
    if (page.value === 3 || index < done.value) return sent.value
    if (stopped.value) return 'Canceled'
    if (index > done.value) return 'Queued'
    return paused.value ? 'Paused' : 'Downloading'
  }
  let timer: number
  function go(next: number, repeat = false) {
    clearInterval(timer)
    stopped.value = false
    page.value = next
    if (next === 0) folder.value = false
    paused.value = false
    retry.value = repeat
    done.value = 0
    if (next === 2) {
      timer = window.setInterval(
        () => {
          if (
            !paused.value &&
            !stopped.value &&
            !ui.dialog.value &&
            ++done.value >= batch.value.length
          ) {
            go(3, repeat)
            ui.notify(
              folder.value
                ? 'Files saved. You can check the folder now.'
                : 'Downloads sent. Wait for your browser to finish.',
              'success',
            )
          }
        },
        Math.max(480, 2400 / batch.value.length),
      )
    }
  }
  onUnmounted(() => clearInterval(timer))
  const initial = steps.indexOf(new URLSearchParams(location.search).get('step') || 'library')
  go(Math.max(initial, 0))
  return reactive({
    ...ui,
    stopped,
    page,
    selection,
    mode,
    wide,
    tall,
    absent,
    total,
    files,
    missing,
    batch,
    active,
    verified,
    folder,
    supportsFolder: 'showDirectoryPicker' in window,
    paused,
    retry,
    done,
    progress,
    title,
    summary,
    note,
    sent,
    status,
    go,
    verify,
  })
}
export type Flow = ReturnType<typeof createFlow>
