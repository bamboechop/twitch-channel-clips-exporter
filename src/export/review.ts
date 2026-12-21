import type { TwitchSession } from '../twitch/session'
import type { Clip } from '../library/clips'
import type { Format } from '../app/preferences'
import {
  download,
  RejectedLink,
  TransientTransfer,
  verify,
  verifySavedFile,
  type Orientation,
  type Receipt,
} from '../files/download'
import { Destination, DestinationError } from '../files/destination'
import { downloadLinks } from '../twitch/downloads'
import { delay } from '../twitch/delay'
import { ServiceError } from '../twitch/oauth'
import { folderFiles, reconcile, type Verification } from '../files/verification'
import { Progress } from './progress'

export interface Job {
  readonly clip: Clip
  readonly format: Orientation
  availability: 'Checking' | 'Ready' | 'Unavailable' | 'Could not check'
  transfer: 'Pending' | 'Downloading' | 'Failed' | 'Sent to browser' | 'Saved'
  verification: Verification
  scheduled?: boolean
  receipt?: Receipt
}
export function eligible(job: Job) {
  return job.availability === 'Ready' && job.transfer === 'Pending'
}
export function retryable(job: Job) {
  return (
    job.availability === 'Ready' &&
    job.verification !== 'Verified' &&
    (job.transfer === 'Failed' || job.verification === 'Missing' || job.verification === 'Mismatch')
  )
}
type Phase =
  | 'review'
  | 'checking'
  | 'download'
  | 'pausing'
  | 'paused'
  | 'canceling'
  | 'canceled'
  | 'offline'
  | 'blocked'
  | 'verify'
  | 'results'
class SessionUnavailable extends ServiceError {}
const waits = [2000, 5000, 15000]
export class ExportReview {
  readonly clips: Clip[]
  readonly jobs: Job[]
  readonly formats: Orientation[]
  phase: Phase = 'review'
  batchKind: 'initial' | 'additional' | 'remaining' | 'retry' = 'initial'
  #run?: AbortController
  #hold?: { wait: Promise<void>; release: () => void }
  #writing = false
  #check?: AbortController
  #destinationIssue = ''
  get direct() {
    return !!this.#destination?.folder
  }
  get blocked() {
    return !!this.#destinationIssue
  }
  get remaining() {
    return this.batch.slice(this.done).filter((j) => j.availability === 'Ready')
  }
  current?: Job
  batch: Job[] = []
  additionalBatch = false
  done = 0
  checkedFiles = 0
  verifyingCount = 0
  issue = ''
  retrying = false
  #links = new Map<Job, string>()
  #controller = new AbortController()
  #signal: AbortSignal
  #destination?: Destination
  #progress = new Progress()
  constructor(
    private readonly session: TwitchSession,
    clips: readonly Clip[],
    format: Format,
    private changed: () => void = () => {},
  ) {
    this.#signal = AbortSignal.any([session.signal, this.#controller.signal])
    this.clips = [...new Map(clips.map((c) => [c.id, { ...c }])).values()]
    this.formats = format === 'both' ? ['landscape', 'portrait'] : [format]
    this.jobs = this.clips.flatMap((clip) =>
      this.formats.map((format): Job => ({
        clip,
        format,
        availability: 'Checking',
        transfer: 'Pending',
        verification: 'Unchecked',
      })),
    )
  }
  dispose() {
    this.#controller.abort()
    this.release()
    for (const job of this.jobs) delete job.receipt
    this.#links.clear()
    this.#destination = undefined
  }
  private guard() {
    this.#signal.throwIfAborted()
    this.session.guard()
  }
  private async ready(force = false) {
    this.guard()
    try {
      await this.session.ready(force)
    } catch {
      this.guard()
      throw new SessionUnavailable(
        'Could not validate this session. Check your connection and try again.',
      )
    }
    this.guard()
  }
  private async lookup(clips: Clip[], signal = this.#signal, targets?: Set<Job>) {
    let links: Awaited<ReturnType<typeof downloadLinks>> | undefined
    try {
      links = await downloadLinks(this.session, clips, signal)
    } catch {
      this.guard()
    }
    this.guard()
    signal.throwIfAborted()
    // Both availability retries and link renewals replace the whole clip response.
    // A completed transfer owns its receipt independently of subsequent lookups.
    const ids = new Set(clips.map((clip) => clip.id))
    for (const job of this.jobs) {
      if (!ids.has(job.clip.id)) continue
      if (!targets?.has(job) && job.transfer !== 'Pending' && job.availability !== 'Checking')
        continue
      const url = links?.get(job.clip.id)?.[job.format]
      if (url) this.#links.set(job, url)
      else this.#links.delete(job)
      job.availability = url ? 'Ready' : url === null ? 'Unavailable' : 'Could not check'
    }
    this.changed()
  }
  async check() {
    if (this.phase !== 'review' && this.phase !== 'results') return
    this.guard()
    if (this.clips.some((c) => c.broadcaster_id !== this.session.account?.id))
      throw new ServiceError('Choose clips from your channel.')
    const pending = this.jobs.filter(
      (j) => j.availability === 'Checking' || j.availability === 'Could not check',
    )
    const clips = [...new Set(pending.map((j) => j.clip))]
    if (!clips.length) return
    const previous = this.phase
    this.phase = 'checking'
    for (const job of pending) job.availability = 'Checking'
    this.changed()
    try {
      for (let i = 0; i < clips.length; i += 10) {
        await this.lookup(clips.slice(i, i + 10))
      }
    } finally {
      if (!this.#signal.aborted) {
        this.phase = previous
        this.changed()
      }
    }
  }

  hold() {
    if (this.#hold) return
    let release!: () => void
    const wait = new Promise<void>((resolve) => {
      release = resolve
    })
    this.#hold = { wait, release }
  }
  release() {
    this.#hold?.release()
    this.#hold = undefined
  }
  private transition(phase: Phase) {
    this.phase = phase
    this.changed()
  }
  pause() {
    if (this.phase !== 'download' && this.phase !== 'offline') return
    if (!this.#writing) this.#run?.abort()
    this.transition(this.#run ? 'pausing' : 'paused')
  }
  cancel() {
    if (!['download', 'pausing', 'paused', 'offline', 'blocked'].includes(this.phase)) return
    this.#run?.abort()
    this.release()
    this.transition(this.#run ? 'canceling' : 'canceled')
  }
  disconnect() {
    if (this.phase !== 'download') return
    this.#run?.abort()
    this.transition('offline')
  }
  // A dialog suspends scheduling, never the commit of a file already in flight.
  private async schedule(signal: AbortSignal) {
    while (this.#hold && !signal.aborted) await this.#hold.wait
    this.guard()
    if (this.phase !== 'download') this.#run?.abort()
    signal.throwIfAborted()
  }
  private async refresh(signal: AbortSignal) {
    const jobs = this.remaining
    const clips = [...new Set(jobs.map((j) => j.clip))].slice(0, 10)
    await this.lookup(clips, signal, new Set(jobs))
  }
  metrics() {
    if (this.phase !== 'download' || !this.#writing || this.#hold) return {}
    return this.#progress.read(
      performance.now(),
      this.remaining.map((j) => j.format),
    )
  }
  private async transfer(job: Job, destination: Destination, signal: AbortSignal) {
    let renewed = false,
      retries = 0
    const previous = job.transfer
    while (job.availability === 'Ready') {
      await this.schedule(signal)
      await this.ready()
      await this.schedule(signal)
      if (!this.#links.has(job)) {
        await this.refresh(signal)
        if (!this.#links.has(job)) return
        await this.schedule(signal)
      }
      signal.throwIfAborted()
      this.retrying = false
      job.transfer = 'Downloading'
      this.#writing = true
      this.#progress.begin(performance.now())
      this.changed()
      try {
        const receipt = await download(
          job.clip,
          job.format,
          this.#links.get(job)!,
          signal,
          () => this.ready(),
          destination,
          (bytes, total) => {
            signal.throwIfAborted()
            this.guard()
            this.#progress.update(performance.now(), bytes, total)
          },
        )
        // A fulfilled save means close/click committed. Reconcile even if this
        // run was canceled meanwhile. No successor can start until finally.
        this.guard()
        job.receipt = receipt
        job.verification = 'Unchecked'
        job.transfer = destination.folder ? 'Saved' : 'Sent to browser'
        this.#progress.finish(job.format, receipt.size)
        this.#links.delete(job)
        return
      } catch (error) {
        this.guard()
        job.transfer = previous
        this.#writing = false
        this.#progress.finish(job.format)
        signal.throwIfAborted()
        if (error instanceof SessionUnavailable) throw error
        if (error instanceof DestinationError) {
          job.transfer = 'Failed'
          throw error
        }
        if (error instanceof RejectedLink && !renewed) {
          renewed = true
          this.#links.delete(job)
          await this.schedule(signal)
          await this.refresh(signal)
          continue
        }
        if (error instanceof TransientTransfer && retries < waits.length) {
          this.retrying = true
          this.changed()
          await this.schedule(signal)
          await delay(waits[retries++], signal)
          continue
        }
        this.#links.delete(job)
        job.transfer = 'Failed'
        return
      } finally {
        this.#writing = false
      }
    }
  }
  async checkFile(file: File) {
    if (this.phase !== 'results') return
    const sent = this.jobs.filter((j) => j.transfer === 'Sent to browser')
    if (sent.length !== 1) return
    this.guard()
    const [job] = sent
    job.verification = 'Unchecked'
    this.changed()
    await this.ready()
    const match = await verify(file, job.receipt!)
    this.guard()
    job.verification = match ? 'Verified' : 'Mismatch'
    this.changed()
  }
  get pendingVerification() {
    return this.jobs.filter((j) => j.transfer === 'Saved' && j.verification === 'Unchecked')
  }

  stopChecking() {
    this.#check?.abort()
  }
  async verifyFolder(files?: readonly File[]) {
    if (this.phase !== 'results' || (!files?.length && !this.#destination?.folder)) return
    const saved = this.jobs.filter((j) => j.receipt)
    if (!saved.length) return
    await this.verifyPass(async (signal) => {
      await this.ready()
      const local = files ?? (await folderFiles(this.#destination!.folder!, signal))
      const results = await reconcile(
        saved.map((j) => j.receipt!),
        local,
        signal,
        (done, total) => {
          this.guard()
          this.checkedFiles = done
          this.verifyingCount = total
          this.changed()
        },
      )
      this.guard()
      signal.throwIfAborted()
      for (const job of saved) {
        job.verification = results.get(job.receipt!)!
        if (job.verification === 'Verified' && job.transfer === 'Failed') {
          job.transfer = this.#destination?.folder ? 'Saved' : 'Sent to browser'
        }
      }
    })
  }
  async finishVerification() {
    if (this.phase === 'results') await this.verifySaved()
  }
  private async verifyPass(scan: (signal: AbortSignal) => Promise<void>, total = 0) {
    this.guard()
    const previous = this.phase
    this.#check = new AbortController()
    const signal = AbortSignal.any([this.#signal, this.#check.signal])
    this.checkedFiles = 0
    this.verifyingCount = total
    this.transition('verify')
    try {
      await scan(signal)
    } catch (error) {
      this.guard()
      if (!signal.aborted) throw error
    } finally {
      this.#check = undefined
      if (!this.#signal.aborted) this.transition(previous === 'blocked' ? 'blocked' : 'results')
    }
  }
  private async verifySaved() {
    const saved = this.pendingVerification
    const folder = this.#destination?.folder
    if (!folder || !saved.length) return
    await this.verifyPass(async (signal) => {
      // Only new receipts are unchecked. Keep each finished read on validation failure.
      for (const job of saved) {
        await this.ready()
        signal.throwIfAborted()
        try {
          const match = await verifySavedFile(folder, job.receipt!, signal)
          this.guard()
          signal.throwIfAborted()
          job.verification = match ? 'Verified' : 'Mismatch'
        } catch (error) {
          this.guard()
          signal.throwIfAborted()
          job.verification =
            error instanceof DOMException && error.name === 'NotFoundError'
              ? 'Missing'
              : 'Unreadable'
        }
        this.checkedFiles++
        this.changed()
      }
    }, saved.length)
  }
  private start(batch: Job[], kind: ExportReview['batchKind']) {
    if (this.#run || !batch.length) return
    for (const job of batch) job.scheduled = true
    this.additionalBatch = !!this.batch.length
    this.batch = batch
    this.batchKind = kind
    this.done = 0
    this.#progress = new Progress()
    return this.execute(kind !== 'initial')
  }
  async send(folder?: FileSystemDirectoryHandle) {
    if (this.blocked || !['review', 'results'].includes(this.phase)) return
    this.guard()
    const jobs = this.jobs.filter(eligible)
    if (!jobs.length) return
    this.#destination ??= new Destination(folder)
    await this.start(jobs, this.batch.length ? 'additional' : 'initial')
  }
  async retry(index?: number) {
    if (this.phase !== 'results' || this.blocked) return
    const jobs = this.jobs.filter(
      (job, i) => retryable(job) && (index === undefined || index === i),
    )
    for (const job of jobs) this.#links.delete(job)
    await this.start(jobs, 'retry')
  }
  async resume() {
    if (this.phase === 'paused' && !this.#run) await this.execute(true)
  }
  async reconnect() {
    if (this.phase === 'offline' && !this.#run && !this.#hold) await this.execute(true, true)
  }
  async continueRemaining() {
    if (!['canceled', 'blocked'].includes(this.phase) || this.#run || this.blocked) return
    await this.start(this.remaining, 'remaining')
  }
  async restoreAccess() {
    if (!this.blocked || this.#run || !this.#destination) return
    this.guard()
    await this.#destination.check(true)
    this.guard()
    this.issue = this.#destinationIssue = ''
    this.changed()
  }
  private async execute(validate: boolean, reconnecting = false) {
    this.guard()
    const destination = this.#destination!
    const run = (this.#run = new AbortController())
    const signal = AbortSignal.any([this.#signal, run.signal])
    this.issue = ''
    this.#progress.resetSpeed()
    this.current = this.remaining[0]
    this.transition('download')
    try {
      if (validate) {
        await this.ready(true)
        signal.throwIfAborted()
      }
      await destination.check()
      signal.throwIfAborted()
      while (this.done < this.batch.length) {
        await this.schedule(signal)
        const job = this.batch[this.done]
        if (job.availability === 'Ready') {
          this.current = job
          await this.transfer(job, destination, signal)
        }
        this.done++
        this.current = this.remaining[0]
        this.changed()
      }
      await this.schedule(signal)
      this.current = undefined
      await this.verifySaved()
    } catch (error) {
      this.guard()
      if (!signal.aborted) {
        if (error instanceof DestinationError) {
          this.issue = this.#destinationIssue = error.message
          this.transition('blocked')
          await this.verifySaved()
        } else if (reconnecting && error instanceof SessionUnavailable) {
          this.transition('offline')
        } else throw error
      }
    } finally {
      if (this.#run === run) {
        this.#run = undefined
        this.retrying = false
        if (!this.#signal.aborted) this.settle()
      }
    }
  }
  private settle() {
    this.current = this.remaining[0]
    if (this.phase === 'blocked') return this.changed()
    if (!this.current) return this.transition('results')
    if (this.phase === 'pausing') return this.transition('paused')
    if (this.phase === 'canceling') return this.transition('canceled')
    if (this.phase === 'offline') return this.changed()
    this.transition('results')
  }
}
