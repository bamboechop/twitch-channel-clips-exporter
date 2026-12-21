import { computed, onScopeDispose, readonly, ref, shallowRef, watch } from 'vue'
import { directoryPicker } from '../files/destination'
import type { TwitchSession } from '../twitch/session'
import type { Clip } from '../library/clips'
import type { Format } from '../app/preferences'
import { errorMessage } from '../app/useSession'
import { ExportReview, availabilityIssue, eligible, retryable, type Job } from './review'

function status(job: Job) {
  if (job.transfer === 'Downloading') return job.transfer
  if (availabilityIssue(job)) return job.availability
  if (job.transfer === 'Failed') return 'Failed'
  if (job.verification !== 'Unchecked') return job.verification
  if (job.transfer !== 'Pending') return job.transfer
  return job.availability
}
function present(engine: ExportReview, outcome?: 'verification' | 'batch') {
  const { jobs, clips, formats, current, phase } = engine
  const remaining = new Set(engine.remaining)
  const interrupted = [
    'download',
    'pausing',
    'paused',
    'offline',
    'canceling',
    'canceled',
    'blocked',
  ].includes(phase)
  function label(job: Job) {
    if (interrupted && remaining.has(job)) {
      if (phase === 'canceled') return 'Canceled'
      if (phase === 'paused' && current === job) return 'Paused'
      if (job.transfer !== 'Downloading' && job.transfer !== 'Failed') return 'Queued'
    }
    return status(job)
  }
  const rows = clips.map((clip, i) => {
    const indices = formats.map((_, k) => i * formats.length + k)
    const statuses = indices.map((index) => label(jobs[index]))
    return {
      clip,
      statuses,
      indices,
      issue: statuses.some((s) =>
        ['Failed', 'Missing', 'Mismatch', 'Unreadable', 'Could not check'].includes(s),
      ),
    }
  })
  if (phase === 'results') rows.sort((a, b) => Number(b.issue) - Number(a.issue))
  const retries = jobs.flatMap((job, index) =>
    retryable(job)
      ? [{ index, clip: job.clip, format: job.format, verification: job.verification }]
      : [],
  )
  const ready = jobs.filter(eligible)
  const issues = jobs.filter(availabilityIssue)
  const lost = issues.filter((j) => j.scheduled).length
  const unavailable = issues.filter((j) => j.availability === 'Unavailable')
  const unresolved = new Set(
    issues.filter((j) => j.availability === 'Could not check').map((j) => j.clip),
  ).size
  const checking = rows.filter((r) => r.statuses.includes('Checking')).length
  const receipts = jobs.filter((j) => j.receipt)
  const scheduled = jobs.filter((j) => j.scheduled).length
  const sent = engine.direct ? [] : receipts
  const saved = engine.direct ? receipts.length : 0
  const verified = jobs.filter((j) => j.verification === 'Verified').length
  const failed = jobs.filter((j) => j.transfer === 'Failed').length
  const mismatched = jobs.filter(
    (j) =>
      j.verification === 'Missing' ||
      j.verification === 'Mismatch' ||
      j.verification === 'Unreadable',
  ).length
  return {
    reconnecting: engine.reconnecting,
    outcome,
    interrupted,
    remaining: remaining.size,
    retries,
    missing: jobs.filter((j) => j.verification === 'Missing').length,
    unreadable: jobs.filter((j) => j.verification === 'Unreadable').length,
    kind: engine.batchKind,
    overall: jobs.filter((j) => j.scheduled || eligible(j)).length,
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
    additionalBatch: engine.additionalBatch,
    overallTransfers: `${receipts.length} of ${scheduled} ${scheduled === 1 ? 'file' : 'files'} ${engine.direct ? 'saved' : 'sent to browser'}`,
    unavailableScheduled: unavailable.filter((j) => j.scheduled).length,
    pendingVerification: engine.pendingVerification.length,
    checkedFiles: engine.checkedFiles,
    verifyingCount: engine.verifyingCount,
    current: current && { clip: current.clip, format: current.format },
    retrying: engine.retrying,
    waitingFor: engine.waitingFor,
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
  let online = navigator.onLine
  let recoveryTimer: ReturnType<typeof setTimeout> | undefined
  function scheduleRecovery(ms: number) {
    clearTimeout(recoveryTimer)
    if (online && request?.engine.phase === 'offline' && !busy.value)
      recoveryTimer = setTimeout(() => {
        if (online && request?.engine.phase === 'offline') void run((e) => e.reconnect())
      }, ms)
  }
  function offline() {
    online = false
    clearTimeout(recoveryTimer)
    request?.engine.disconnect()
  }
  function wake() {
    online = navigator.onLine
    if (online) scheduleRecovery(0)
  }
  window.addEventListener('offline', offline)
  window.addEventListener('online', wake)
  window.addEventListener('focus', wake)
  document.addEventListener('visibilitychange', wake)
  let timer: ReturnType<typeof setInterval> | undefined
  function reset() {
    clearTimeout(recoveryTimer)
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
    clearTimeout(recoveryTimer)
    timer = setInterval(() => {
      if (current === request) metrics.value = current.engine.metrics()
    }, 300)
    const { completedChecks, batch, phase } = current.engine
    const recovering = current.engine.phase === 'offline'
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
        const engine = current.engine
        const batchRan = batch !== engine.batch || phase === 'paused' || recovering
        view.value = present(
          engine,
          batchRan
            ? 'batch'
            : completedChecks !== engine.completedChecks
              ? 'verification'
              : undefined,
        )
        busy.value = false
        scheduleRecovery(recovering ? 10000 : 0)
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
        if (!online && engine.phase === 'download') engine.disconnect()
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
    return run((engine) => engine.send(folder))
  }
  function checkFile(file: File) {
    return run((engine) => engine.checkFile(file))
  }
  function finishVerification() {
    return run((engine) => engine.finishVerification())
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
    window.removeEventListener('offline', offline)
    window.removeEventListener('online', wake)
    window.removeEventListener('focus', wake)
    document.removeEventListener('visibilitychange', wake)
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
    atRisk,
    hold: () => request?.engine.hold(),
    release: () => {
      request?.engine.release()
      scheduleRecovery(0)
    },
    pause: () => request?.engine.pause(),
    cancel: () => request?.engine.cancel(),
    resume: () => run((e) => e.resume()),
    restoreAccess: () => run((e) => e.restoreAccess()),
    continueRemaining: () => run((e) => e.continueRemaining()),
    retry: (index?: number) => run((e) => e.retry(index)),
    verifyFolder: (files?: File[]) => run((e) => e.verifyFolder(files)),
    stopChecking: () => request?.engine.stopChecking(),
    check,
    send,
    choose,
    browser,
    checkFile,
    finishVerification,
  }
}
