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
import { Progress } from './progress'

export interface Job {
  readonly clip: Clip
  readonly format: Orientation
  availability: 'Checking' | 'Ready' | 'Unavailable' | 'Could not check'
  transfer: 'Pending' | 'Downloading' | 'Failed' | 'Sent to browser' | 'Saved'
  verification: 'Unchecked' | 'Verified' | 'Mismatch' | 'Unreadable'
  scheduled?: boolean
  receipt?: Receipt
}
export function eligible(job: Job) {
  return job.availability === 'Ready' && job.transfer === 'Pending'
}
class SessionUnavailable extends ServiceError {}
const waits = [2000, 5000, 15000]
export class ExportReview {
  readonly clips: Clip[]
  readonly jobs: Job[]
  readonly formats: Orientation[]
  phase: 'review' | 'checking' | 'download' | 'verify' | 'results' = 'review'
  current?: Job
  batch: Job[] = []
  additionalBatch = false
  done = 0
  checkedFiles = 0
  verifyingCount = 0
  issue = ''
  blocked = false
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
    this.#links.clear()
    this.#destination = undefined
  }
  private guard() {
    this.#signal.throwIfAborted()
    this.session.guard()
  }
  private async ready() {
    this.guard()
    try {
      await this.session.ready()
    } catch {
      this.guard()
      throw new SessionUnavailable(
        'Could not validate this session. Check your connection and try again.',
      )
    }
    this.guard()
  }
  private async lookup(clips: Clip[]) {
    let links: Awaited<ReturnType<typeof downloadLinks>> | undefined
    try {
      links = await downloadLinks(this.session, clips, this.#signal)
    } catch {
      this.guard()
    }
    this.guard()
    // Both availability retries and link renewals replace the whole clip response.
    // A completed transfer owns its receipt independently of subsequent lookups.
    const ids = new Set(clips.map((clip) => clip.id))
    for (const job of this.jobs) {
      if (!ids.has(job.clip.id)) continue
      if (job.transfer !== 'Pending' && job.transfer !== 'Downloading') continue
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
  // Refresh only on evidence of rejection. Newly discovered jobs aren't in the frozen batch.
  private async refresh(index: number) {
    const clips = [
      ...new Set(
        this.batch
          .slice(index)
          .filter((j) => this.#links.has(j))
          .map((j) => j.clip),
      ),
    ].slice(0, 10)
    await this.lookup(clips)
  }
  metrics() {
    return this.#progress.read(
      performance.now(),
      this.batch
        .slice(this.done)
        .filter((j) => this.#links.has(j))
        .map((j) => j.format),
    )
  }
  private async transfer(job: Job, index: number, destination: Destination) {
    let renewed = false,
      retries = 0
    while (this.#links.has(job)) {
      await this.ready()
      this.retrying = false
      job.transfer = 'Downloading'
      this.#progress.begin(performance.now())
      this.changed()
      try {
        const receipt = await download(
          job.clip,
          job.format,
          this.#links.get(job)!,
          this.#signal,
          () => this.ready(),
          destination,
          (bytes, total) => {
            this.guard()
            this.#progress.update(performance.now(), bytes, total)
          },
        )
        this.guard()
        job.receipt = receipt
        job.transfer = destination.folder ? 'Saved' : 'Sent to browser'
        this.#progress.finish(job.format, receipt.size)
        this.#links.delete(job)
        return
      } catch (error) {
        this.guard()
        this.#progress.finish(job.format)
        if (error instanceof SessionUnavailable) throw error
        if (error instanceof RejectedLink && !renewed) {
          renewed = true
          await this.refresh(index)
          if (!this.#links.has(job)) {
            job.transfer = 'Pending'
            return
          }
          continue
        }
        if (error instanceof TransientTransfer && retries < waits.length) {
          this.retrying = true
          this.changed()
          await delay(waits[retries++], this.#signal)
          continue
        }
        this.#links.delete(job)
        job.transfer = 'Failed'
        if (error instanceof DestinationError) throw error
        return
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
  async finishVerification() {
    const folder = this.#destination?.folder
    if (this.phase !== 'results' || !folder || !this.pendingVerification.length) return
    this.guard()
    try {
      await this.verifySaved(folder)
    } finally {
      this.showResults()
    }
  }
  private async verifySaved(folder: FileSystemDirectoryHandle) {
    // A validation interruption can leave unchecked receipts from an earlier batch.
    const saved = this.pendingVerification
    if (!saved.length) return
    this.checkedFiles = 0
    this.verifyingCount = saved.length
    this.phase = 'verify'
    this.changed()
    for (const job of saved) {
      await this.ready()
      const receipt = job.receipt!
      try {
        const match = await verifySavedFile(folder, receipt, this.#signal)
        this.guard()
        job.verification = match ? 'Verified' : 'Mismatch'
      } catch {
        this.guard()
        job.verification = 'Unreadable'
      }
      this.checkedFiles++
      this.changed()
    }
  }
  async send(folder?: FileSystemDirectoryHandle) {
    if (this.blocked || (this.phase !== 'review' && this.phase !== 'results')) return
    this.guard()
    const batch = this.jobs.filter(eligible)
    if (!batch.length) return
    const destination = (this.#destination ??= new Destination(folder))
    for (const job of batch) job.scheduled = true
    this.additionalBatch = this.batch.length > 0
    this.batch = batch
    this.done = 0
    this.issue = ''
    this.#progress = new Progress()
    this.phase = 'download'
    try {
      for (const [index, job] of batch.entries()) {
        this.guard()
        if (eligible(job)) {
          this.current = job
          try {
            await this.transfer(job, index, destination)
          } catch (error) {
            this.guard()
            if (!(error instanceof DestinationError)) throw error
            this.blocked = true
            this.issue = error.message
            this.done++
            break
          }
        }
        this.done++
      }
      this.current = undefined
      if (destination.folder) await this.verifySaved(destination.folder)
    } finally {
      this.showResults()
    }
  }
  private showResults() {
    if (this.#signal.aborted) return
    if (this.current?.transfer === 'Downloading') this.current.transfer = 'Pending'
    this.current = undefined
    this.phase = 'results'
    this.changed()
  }
}
