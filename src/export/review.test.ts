import { it, expect, vi, afterEach } from 'vitest'
import { clip } from '../../tests/support/clips'
import { ExportReview, eligible } from './review'
import type { TwitchSession } from '../twitch/session'
import { Destination } from '../files/destination'
import { Progress } from './progress'
const media = () => new Response('0000ftypdata')
function setup(count: number, format: 'both' | 'landscape' = 'landscape') {
  const controller = new AbortController()
  const lookup = vi.fn(async (ids: string[]): Promise<unknown[]> =>
    ids
      .map((id) => ({
        clip_id: id,
        landscape_download_url: 'https://example.test/' + id,
        portrait_download_url: null,
      }))
      .reverse(),
  )
  const session = {
    account: { id: 'owner' },
    signal: controller.signal,
    guard: () => controller.signal.throwIfAborted(),
    ready: async () => {},
    get: (_path: string, params: URLSearchParams) => lookup(params.getAll('clip_id')),
  } as unknown as TwitchSession
  const clips = Array.from({ length: count }, (_, i) => clip(i))
  const engine = new ExportReview(session, [...clips, clips[0]], format)
  const save = vi.spyOn(Destination.prototype, 'save').mockImplementation(async (_blob, r) => r)
  const fetch = vi.fn(async (url: string) => {
    expect(url).toMatch(/^https:/)
    return media()
  })
  vi.stubGlobal('fetch', fetch)
  return { engine, controller, lookup, fetch, save, clips, session }
}
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
it('runs 300 files once across two explicit starts, discarding duplicate IDs and retaining only receipts', async () => {
  const { engine, lookup, fetch, save, clips } = setup(300)
  const standard = lookup.getMockImplementation()!
  lookup.mockImplementationOnce((ids) => standard(ids.slice(5)))
  await engine.check()
  expect(lookup).toHaveBeenCalledTimes(30)
  expect(engine.jobs.filter(eligible)).toHaveLength(295)
  expect(engine.jobs.slice(0, 5).every((j) => j.availability === 'Could not check')).toBe(true)
  let active = 0,
    peak = 0
  fetch.mockImplementation(async () => {
    peak = Math.max(peak, ++active)
    await Promise.resolve()
    active--
    return media()
  })
  await Promise.all([engine.send(), engine.send(), engine.check()])
  expect(peak).toBe(1)
  expect(engine.done).toBe(295)
  const first = engine.jobs[5].receipt
  await engine.check()
  expect(lookup).toHaveBeenLastCalledWith(clips.slice(0, 5).map((c) => c.id))
  expect(fetch).toHaveBeenCalledTimes(295)
  await engine.send()
  expect(engine.batch).toHaveLength(5)
  expect(engine.jobs[5].receipt).toBe(first)
  expect(save).toHaveBeenCalledTimes(300)
  expect(new Set(fetch.mock.calls.map(([url]) => url)).size).toBe(300)
  expect(
    engine.jobs.every((j) => j.receipt?.size === 12 && Object.keys(j.receipt).length === 3),
  ).toBe(true)
  expect(JSON.stringify(engine.jobs)).not.toContain('example.test')
})
it('isolates failed batches and reconciles both orientations of unresolved clips', async () => {
  const { engine, lookup } = setup(12, 'both')
  lookup.mockRejectedValueOnce(Error()).mockResolvedValueOnce([
    {
      clip_id: clip(11).id,
      portrait_download_url: 'http://example.test',
      landscape_download_url: null,
    },
    { clip_id: clip(10).id, portrait_download_url: 'https://example.test/tall' },
  ])
  await engine.check()
  expect(engine.jobs.slice(-4).map((j) => j.availability)).toEqual([
    'Could not check',
    'Ready',
    'Unavailable',
    'Could not check',
  ])
  await engine.check()
  expect(engine.jobs.slice(-4).map((j) => j.availability)).toEqual([
    'Ready',
    'Unavailable',
    'Ready',
    'Unavailable',
  ])
})
it('drops a stale landscape link when retrying a missing portrait field', async () => {
  const { engine, lookup, fetch, save } = setup(1, 'both')
  const clip_id = clip(0).id
  lookup
    .mockResolvedValueOnce([{ clip_id, landscape_download_url: 'https://example.test/old' }])
    .mockResolvedValueOnce([
      { clip_id, landscape_download_url: null, portrait_download_url: 'https://example.test/tall' },
    ])
  await engine.check()
  expect(engine.jobs.map((j) => j.availability)).toEqual(['Ready', 'Could not check'])
  await engine.check()
  expect(engine.jobs.map((j) => j.availability)).toEqual(['Unavailable', 'Ready'])
  expect(fetch).not.toHaveBeenCalled()
  await engine.send()
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(['https://example.test/tall'])
  expect(save).toHaveBeenCalledTimes(1)
})
it('replaces valid links only for affected clips and discards links on omission', async () => {
  const { engine, lookup, fetch, clips } = setup(3, 'both')
  lookup
    .mockResolvedValueOnce(
      clips.map(({ id }, i) => ({
        clip_id: id,
        landscape_download_url: 'https://example.test/old' + i,
        portrait_download_url: i === 2 ? null : undefined,
      })),
    )
    .mockResolvedValueOnce([
      {
        clip_id: clips[0].id,
        landscape_download_url: 'https://example.test/new',
        portrait_download_url: null,
      },
    ])
  await engine.check()
  await engine.check()
  expect(lookup).toHaveBeenLastCalledWith([clips[0].id, clips[1].id])
  expect(engine.jobs.slice(2, 4).map((j) => j.availability)).toEqual([
    'Could not check',
    'Could not check',
  ])
  await engine.send()
  expect(fetch.mock.calls.map(([url]) => url)).toEqual([
    'https://example.test/new',
    'https://example.test/old2',
  ])
})
it('preserves a completed handoff when the sibling format becomes ready', async () => {
  const { engine, lookup, fetch, save } = setup(1, 'both')
  const clip_id = clip(0).id
  lookup
    .mockResolvedValueOnce([{ clip_id, landscape_download_url: 'https://example.test/wide' }])
    .mockResolvedValueOnce([
      { clip_id, landscape_download_url: null, portrait_download_url: 'https://example.test/tall' },
    ])
  await engine.check()
  await engine.send()
  const first = engine.jobs[0]
  const receipt = first.receipt
  await engine.check()
  expect(first.availability).toBe('Ready')
  expect(first.transfer).toBe('Sent to browser')
  expect(fetch).toHaveBeenCalledTimes(1)
  await engine.send()
  expect(engine.batch).toEqual([engine.jobs[1]])
  expect(first.receipt).toBe(receipt)
  expect(save).toHaveBeenCalledTimes(2)
})
it('refreshes the next ten IDs on rejection, respects changed availability and never substitutes', async () => {
  const { engine, lookup, fetch, clips } = setup(12, 'both')
  await engine.check()
  fetch.mockResolvedValueOnce(new Response(null, { status: 403 }))
  lookup.mockImplementationOnce(async (ids) =>
    ids.map((clip_id, i) => ({
      clip_id,
      landscape_download_url: i === 1 ? null : 'https://example.test/fresh/' + clip_id,
      portrait_download_url: i === 1 ? 'https://example.test/tall' : null,
    })),
  )
  await engine.send()
  expect(lookup).toHaveBeenLastCalledWith(clips.slice(0, 10).map((c) => c.id))
  expect(fetch.mock.calls[1][0]).toContain('/fresh/')
  expect(fetch).toHaveBeenCalledTimes(12)
  expect(engine.jobs[2].availability).toBe('Unavailable')
  expect(engine.jobs.filter(eligible)).toEqual([engine.jobs[3]])
  await engine.send()
  expect(fetch.mock.calls.at(-1)?.[0]).toBe('https://example.test/tall')
})
it('gives a rejected link one renewal and continues on a second rejection', async () => {
  const { engine, lookup, fetch } = setup(2)
  await engine.check()
  for (let n = 0; n < 2; n++) fetch.mockResolvedValueOnce(new Response(null, { status: 401 }))
  await engine.send()
  expect(lookup).toHaveBeenCalledTimes(2)
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(engine.jobs.map((j) => j.transfer)).toEqual(['Failed', 'Sent to browser'])
})
it('retries transient errors at 2, 5 and 15 seconds then continues with the next job', async () => {
  vi.useFakeTimers()
  const { engine, fetch, save } = setup(2)
  await engine.check()
  const attempts: number[] = []
  const start = Date.now()
  fetch.mockImplementation(async () => {
    attempts.push(Date.now() - start)
    return attempts.length < 6 ? new Response(null, { status: 503 }) : media()
  })
  const run = engine.send()
  await vi.runAllTimersAsync()
  await run
  expect(attempts).toEqual([0, 2000, 7000, 22000, 22000, 24000])
  expect(engine.jobs.map((j) => j.transfer)).toEqual(['Failed', 'Sent to browser'])
  expect(save).toHaveBeenCalledTimes(1)
})
it('ignores late lookup and media responses after disposal or session expiry', async () => {
  const a = setup(1)
  const check = a.engine.check()
  a.engine.dispose()
  await expect(check).rejects.toThrow()
  expect(a.engine.jobs[0].availability).toBe('Checking')
  const b = setup(2)
  await b.engine.check()
  b.fetch.mockImplementationOnce(async () => {
    b.controller.abort()
    return media()
  })
  await expect(b.engine.send()).rejects.toThrow()
  expect(b.fetch).toHaveBeenCalledTimes(1)
  expect(b.save).not.toHaveBeenCalled()
})
it('interrupts transfer backoff on session end', async () => {
  vi.useFakeTimers()
  const { engine, controller, fetch } = setup(1)
  await engine.check()
  fetch.mockRejectedValueOnce(new TypeError())
  const run = engine.send()
  await vi.advanceTimersByTimeAsync(100)
  expect(engine.retrying).toBe(true)
  controller.abort()
  await expect(run).rejects.toThrow()
  expect(vi.getTimerCount()).toBe(0)
})
it('measures active bytes, hides stalled samples and estimates each remaining format independently', () => {
  const p = new Progress()
  p.begin(0)
  p.update(100, 100, 2000)
  expect(p.read(100, ['landscape'])).toEqual({ fraction: 0.05 })
  for (const time of [500, 1000, 1500]) p.update(time, time, 2000)
  expect(p.read(1500, ['landscape'])).toMatchObject({ speed: 1000, seconds: 0.5, total: 2000 })
  expect(p.read(1500, ['landscape', 'portrait']).seconds).toBeUndefined()
  expect(p.read(6000, ['landscape']).speed).toBeUndefined()
  for (let i = 0; i < 3; i++) {
    p.finish('landscape', 2000)
    p.finish('portrait', 4000)
  }
  p.begin(7000)
  for (const time of [500, 1000, 1500]) p.update(7000 + time, time)
  expect(p.read(8500, ['portrait', 'landscape'])).toMatchObject({
    speed: 1000,
    total: 24000,
    seconds: 4.5,
    fraction: undefined,
  })
  p.update(9000, 3900)
  expect(p.read(9000, ['portrait']).seconds).toBeUndefined()
})

function folderRun(run = setup(3)) {
  const read = vi.fn(async (name: string) => ({
    getFile: async () => new File(['0000ftypdata'], name),
  }))
  const folder = { getFileHandle: read } as unknown as FileSystemDirectoryHandle
  const ready = vi.spyOn(run.session, 'ready')
  return { ...run, folder, read, ready }
}
it('keeps verified saves intact when a sibling check discovers another orientation', async () => {
  const { engine, lookup, fetch, save, read, folder } = folderRun(setup(1, 'both'))
  const clip_id = clip(0).id
  lookup
    .mockResolvedValueOnce([{ clip_id, landscape_download_url: 'https://example.test/first' }])
    .mockResolvedValueOnce([
      {
        clip_id,
        landscape_download_url: null,
        portrait_download_url: 'https://example.test/second',
      },
    ])
  await engine.check()
  await engine.send(folder)
  const receipt = engine.jobs[0].receipt
  await engine.check()
  expect(engine.jobs[0].verification).toBe('Verified')
  expect(fetch).toHaveBeenCalledTimes(1)
  await engine.send()
  expect(engine.jobs[0].receipt).toBe(receipt)
  expect(engine.jobs.map((j) => j.verification)).toEqual(['Verified', 'Verified'])
  expect(read.mock.calls.map(([name]) => name)).toEqual(engine.jobs.map((j) => j.receipt!.filename))
  expect(save).toHaveBeenCalledTimes(2)
  expect(fetch).toHaveBeenCalledTimes(2)
})
it('includes an earlier unchecked save when the remaining downloads start after validation recovers', async () => {
  const { engine, save, ready, fetch, read, folder } = folderRun()
  await engine.check()
  save.mockImplementationOnce(async (_blob, receipt) => {
    ready.mockRejectedValueOnce(Error())
    return receipt
  })
  await expect(engine.send(folder)).rejects.toThrow('validate')
  expect(engine.jobs.map((j) => j.transfer)).toEqual(['Saved', 'Pending', 'Pending'])
  const receipt = engine.jobs[0].receipt
  await engine.send()
  expect(engine.jobs[0].receipt).toBe(receipt)
  expect(engine.jobs.map((j) => j.verification)).toEqual(['Verified', 'Verified', 'Verified'])
  expect(engine.done).toBe(2)
  expect(engine.checkedFiles).toBe(3)
  expect(engine.verifyingCount).toBe(3)
  expect(read).toHaveBeenCalledTimes(3)
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(save).toHaveBeenCalledTimes(3)
})
it('finishes interrupted verification without repeating a read, download or write', async () => {
  const { engine, save, ready, fetch, read, folder } = folderRun()
  await engine.check()
  const normal = read.getMockImplementation()!
  read.mockImplementationOnce(async (name) => {
    ready.mockRejectedValueOnce(Error())
    return normal(name)
  })
  await expect(engine.send(folder)).rejects.toThrow('validate')
  expect(engine.jobs.map((j) => j.verification)).toEqual(['Verified', 'Unchecked', 'Unchecked'])
  expect(engine.checkedFiles).toBe(1)
  ready.mockRejectedValueOnce(Error())
  await expect(engine.finishVerification()).rejects.toThrow('validate')
  expect(engine.checkedFiles).toBe(0)
  expect(engine.jobs[0].verification).toBe('Verified')
  await Promise.all([engine.finishVerification(), engine.finishVerification()])
  await engine.finishVerification()
  expect(engine.phase).toBe('results')
  expect(engine.checkedFiles).toBe(2)
  expect(engine.verifyingCount).toBe(2)
  expect(engine.jobs.every((j) => j.verification === 'Verified')).toBe(true)
  expect(read.mock.calls.map(([name]) => name)).toEqual(engine.jobs.map((j) => j.receipt!.filename))
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(save).toHaveBeenCalledTimes(3)
})
it('ignores a folder read that completes after disposal', async () => {
  const { engine, read, folder } = folderRun()
  await engine.check()
  const normal = read.getMockImplementation()!
  read.mockImplementationOnce(async (name) => {
    engine.dispose()
    return normal(name)
  })
  await expect(engine.send(folder)).rejects.toThrow()
  expect(read).toHaveBeenCalledTimes(1)
  expect(engine.jobs.every((j) => j.verification === 'Unchecked')).toBe(true)
})

it('stops on a failed write, verifies earlier saves once and reports a same-size mismatch', async () => {
  const { engine, fetch, save } = setup(4)
  save.mockRestore()
  const operations: string[] = []
  const files = new Map<string, Blob>()
  const folder = {
    async getFileHandle(name: string, options?: { create: boolean }) {
      if (!files.has(name)) {
        if (!options?.create) throw new DOMException('missing', 'NotFoundError')
        files.set(name, new Blob())
      }
      return {
        async getFile() {
          const file = files.get(name)!
          if (file.size) {
            operations.push('verify')
            if (name.includes('clip-0001')) return new File(['0000ftypxxxx'], name)
          }
          return new File([file], name)
        },
        async createWritable() {
          let incoming: Blob
          return {
            async write(data: Blob) {
              incoming = data
            },
            async close() {
              if (name.includes('clip-0002')) throw new DOMException('full', 'QuotaExceededError')
              operations.push('save')
              files.set(name, incoming)
            },
            async abort() {
              operations.push('abort')
            },
          }
        },
      }
    },
  } as unknown as FileSystemDirectoryHandle
  await engine.check()
  await engine.send(folder)
  await engine.send()
  expect(engine.blocked).toBe(true)
  expect(engine.issue).toContain('free space')
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(operations).toEqual(['save', 'save', 'abort', 'verify', 'verify'])
  expect(engine.jobs.map((j) => j.transfer)).toEqual(['Saved', 'Saved', 'Failed', 'Pending'])
  expect(engine.jobs.map((j) => j.verification)).toEqual([
    'Verified',
    'Mismatch',
    'Unchecked',
    'Unchecked',
  ])
  expect(engine.jobs[2].receipt).toBeUndefined()
})
