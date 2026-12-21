import { computed, onScopeDispose, readonly, ref, shallowRef, watch } from 'vue'
import { verify } from '../files/download'
import { directoryPicker } from '../files/destination'
import type { TwitchSession } from '../twitch/session'
import type { Clip } from '../library/clips'
import type { Format } from '../app/preferences'
import { errorMessage } from '../app/useSession'
import { ExportReview, eligible, type Job } from './review'

function status(job: Job) {
  if (job.verification !== 'Unchecked') return job.verification
  if (job.transfer !== 'Pending') return job.transfer
  return job.availability
}
function present(engine: ExportReview) {
  const { jobs, clips, formats, current, phase } = engine
  const rows = clips.map((clip, i) => ({
    clip,
    statuses: formats.map((_, k) => status(jobs[i * formats.length + k])),
  }))
  const ready = jobs.filter(eligible)
  const lost = jobs.filter((j) => j.scheduled && j.availability !== 'Ready').length
  const unavailable = jobs.filter((j) => j.availability === 'Unavailable')
  const unresolved = rows.filter((r) => r.statuses.includes('Could not check')).length
  const checking = rows.filter((r) => r.statuses.includes('Checking')).length
  const sent = jobs.filter((j) => j.transfer === 'Sent to browser')
  const saved = jobs.filter((j) => j.transfer === 'Saved').length
  const verified = jobs.filter((j) => j.verification === 'Verified').length
  const failed = jobs.filter((j) => j.transfer === 'Failed').length
  const mismatched = jobs.filter(
    (j) => j.verification === 'Mismatch' || j.verification === 'Unreadable',
  ).length
  return {
    clips,
    formats,
    rows,
    phase,
    unresolved,
    checked: clips.length - unresolved - checking,
    ready: ready.length,
    counts: formats.map((format) => ({
      format,
      ready: ready.filter((j) => j.format === format).length,
      missing: unavailable.filter((j) => j.format === format).length,
    })),
    sent: sent.length,
    saved,
    verified,
    failed,
    mismatched,
    unverified: sent.length + saved - verified,
    manual: sent.length === 1 ? sent[0].receipt?.filename : undefined,
    done: engine.done,
    total: engine.batch.length,
    checkedFiles: engine.checkedFiles,
    verifyingCount: engine.verifyingCount,
    current: current && { clip: current.clip, format: current.format },
    retrying: engine.retrying,
    blocked: engine.blocked,
    lost,
    issue:
      engine.issue ||
      (lost
        ? 'Some links changed. Twitch marked a format unavailable or could not confirm it.'
        : ''),
    started: !!engine.batch.length,
  }
}

export function useExportReview(onSessionEnd: (session: TwitchSession, error: unknown) => void) {
  const view = shallowRef<ReturnType<typeof present>>()
  const metrics = shallowRef<ReturnType<ExportReview['metrics']>>({})
  const busy = ref(false)
  const error = ref('')
  const folderName = ref('')
  const denied = ref(false)
  const pickerHint = ref(false)
  const pick = directoryPicker()
  let folder: FileSystemDirectoryHandle | undefined
  let request: { engine: ExportReview; session: TwitchSession } | undefined
  let timer: ReturnType<typeof setInterval> | undefined
  function reset() {
    request?.engine.dispose()
    clearInterval(timer)
    view.value = request = folder = undefined
    folderName.value = error.value = ''
    metrics.value = {}
    pickerHint.value = denied.value = busy.value = false
  }
  async function run(task: (engine: ExportReview, session: TwitchSession) => Promise<void>) {
    const current = request
    if (!current || busy.value) return
    busy.value = true
    error.value = ''
    try {
      current.session.guard()
      await task(current.engine, current.session)
      current.session.guard()
    } catch (cause) {
      if (current !== request) return
      if (current.session.signal.aborted) onSessionEnd(current.session, cause)
      else error.value = errorMessage(cause)
    } finally {
      if (current === request) {
        clearInterval(timer)
        metrics.value = {}
        view.value = present(current.engine)
        busy.value = false
      }
    }
  }
  function check() {
    return run((engine) => engine.check())
  }
  function open(session: TwitchSession, clips: Clip[], format: Format) {
    if (request) return
    const engine = new ExportReview(session, clips, format, () => {
      if (request?.engine === engine) {
        metrics.value = {}
        view.value = present(engine)
      }
    })
    request = { engine, session }
    view.value = present(engine)
    return check()
  }
  const atRisk = computed(() => {
    const state = view.value
    return (
      !!state?.started &&
      !!(state.unverified || state.unresolved || state.failed || state.ready || state.lost)
    )
  })
  function back() {
    if (
      busy.value ||
      (atRisk.value &&
        !window.confirm('Return to the library and discard export progress and receipts?'))
    )
      return false
    reset()
    return true
  }
  function choose() {
    if (!pick || view.value?.started) return
    return run(async (engine, session) => {
      try {
        const handle = await pick({ mode: 'readwrite' })
        if (request?.engine !== engine) return
        session.guard()
        pickerHint.value = false
        folder = handle
        folderName.value = handle.name
        denied.value = false
      } catch (cause) {
        if (request?.engine !== engine) return
        if (cause instanceof DOMException && cause.name === 'AbortError') pickerHint.value = true
        else denied.value = true
      }
    })
  }
  function browser() {
    if (busy.value || view.value?.started) return
    pickerHint.value = false
    folder = undefined
    folderName.value = ''
    denied.value = false
  }
  function send() {
    if (denied.value) return
    return run(async (engine) => {
      timer = setInterval(() => {
        if (request?.engine === engine) metrics.value = engine.metrics()
      }, 300)
      await engine.send(folder)
    })
  }
  function checkFile(file: File) {
    if (!view.value?.manual) return
    return run(async (engine, session) => {
      const job = engine.jobs.find((j) => j.transfer === 'Sent to browser')!
      job.verification = 'Unchecked'
      view.value = present(engine)
      await session.ready()
      const match = await verify(file, job.receipt!)
      session.guard()
      if (request?.engine === engine) job.verification = match ? 'Verified' : 'Mismatch'
    })
  }
  function warnBeforeUnload(e: BeforeUnloadEvent) {
    e.preventDefault()
    e.returnValue = ''
  }
  watch(
    () => busy.value || atRisk.value,
    (atRisk) => {
      if (atRisk) window.addEventListener('beforeunload', warnBeforeUnload)
      else window.removeEventListener('beforeunload', warnBeforeUnload)
    },
    { flush: 'sync' },
  )
  onScopeDispose(() => {
    reset()
    window.removeEventListener('beforeunload', warnBeforeUnload)
  })
  return {
    active: computed(() => !!view.value),
    view: computed(() => (view.value && readonly(view.value))!),
    metrics: readonly(metrics),
    busy: readonly(busy),
    error: readonly(error),
    folderName: readonly(folderName),
    denied: readonly(denied),
    pickerHint: readonly(pickerHint),
    supportsFolder: !!pick,
    open,
    reset,
    back,
    check,
    send,
    choose,
    browser,
    checkFile,
  }
}
