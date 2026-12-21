import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TwitchSession } from './session'
import { scope } from './oauth'
import type { Clip } from '../library/clips'
import { clipPage } from './inventory'
import { ExportReview } from '../export/review'

describe('Twitch session', () => {
  const client = 'public-client'
  let s: TwitchSession
  let refreshes = 0,
    validations = 0,
    reads = 0,
    expires = 60,
    refuse = false,
    owner = 'owner',
    foreign = false,
    granted = [scope],
    responseClient = client,
    links: unknown[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01'))
    refreshes = validations = reads = 0
    expires = 60
    refuse = foreign = false
    owner = 'owner'
    granted = [scope]
    responseClient = client
    links = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        if (url.endsWith('/token')) {
          if ((init.body as URLSearchParams).get('grant_type') === 'refresh_token') {
            refreshes++
            if (refuse) return new Response(null, { status: 400 })
          }
          return Response.json({
            access_token: 'access' + refreshes,
            refresh_token: 'refresh' + refreshes,
            expires_in: expires,
          })
        }
        if (url.endsWith('/validate')) {
          validations++
          return Response.json({
            client_id: responseClient,
            user_id: owner,
            login: 'channel',
            scopes: granted,
          })
        }
        const u = new URL(url)
        expect(u.searchParams.get('broadcaster_id')).toBe('owner')
        if (u.pathname.endsWith('/downloads')) {
          expect(u.searchParams.get('editor_id')).toBe('owner')
          return Response.json({ data: links })
        }
        reads++
        return Response.json({
          data: [
            {
              id: 'one',
              broadcaster_id: foreign ? 'foreign' : 'owner',
              creator_name: 'viewer',
              created_at: '2025-01-01T00:00:00Z',
            },
          ],
        })
      }),
    )
    s = new TwitchSession(client)
  })
  afterEach(() => {
    s.close()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
  const firstClip = async (session: TwitchSession) =>
    (
      await clipPage(
        session,
        { from: Date.parse('2025-01-01'), to: Date.parse('2026-01-01') },
        session.signal,
      )
    ).data[0]
  const login = () => s.login({ grant_type: 'authorization_code' })
  it('validates at login and accepts a viewer-created clip on the owner channel', async () => {
    await login()
    expect(validations).toBe(1)
    expect((await firstClip(s))?.creator_name).toBe('viewer')
  })
  it.each(['client', 'scope'])('rejects invalid %s at login', async (what) => {
    if (what === 'client') responseClient = 'other'
    else granted = []
    await expect(login()).rejects.toThrow('permission')
    expect(s.signal.aborted).toBe(true)
  })
  it('shares a refresh across expired reads and validates the rotated token', async () => {
    await login()
    vi.advanceTimersByTime(60000)
    await Promise.all([firstClip(s), firstClip(s)])
    expect([refreshes, validations, reads]).toEqual([1, 2, 2])
  })
  it('replays concurrent 401 reads only once each', async () => {
    await login()
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
    await Promise.all([firstClip(s), firstClip(s)])
    expect(refreshes).toBe(1)
    expect(reads).toBe(2)
  })
  it('checks hourly and closes on changed identity', async () => {
    expires = 9000
    await login()
    owner = 'changed'
    vi.advanceTimersByTime(3600000)
    await expect(firstClip(s)).rejects.toThrow()
    expect(s.account).toBeUndefined()
    expect(reads).toBe(0)
  })
  it('stops concurrent reads if a rotated token has lost its clip scope', async () => {
    await login()
    granted = []
    vi.advanceTimersByTime(60000)
    const results = await Promise.allSettled([firstClip(s), firstClip(s)])
    expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected'])
    expect([refreshes, validations, reads]).toEqual([1, 2, 0])
    expect(s.account).toBeUndefined()
    expect(s.signal.aborted).toBe(true)
  })
  it('retains the original 24-hour limit across renewals', async () => {
    await login()
    vi.advanceTimersByTime(23 * 3600000)
    await s.ready()
    vi.advanceTimersByTime(3600000)
    await expect(s.ready()).rejects.toThrow('24-hour')
    expect(s.account).toBeUndefined()
  })
  it('ends a revoked session', async () => {
    await login()
    refuse = true
    vi.advanceTimersByTime(60000)
    await expect(firstClip(s)).rejects.toThrow('expired')
    expect(s.signal.aborted).toBe(true)
  })
  it('discards a refresh returned after sign-out', async () => {
    await login()
    vi.advanceTimersByTime(60000)
    let resolve!: (r: Response) => void
    vi.mocked(fetch).mockReturnValueOnce(new Promise((r) => (resolve = r)))
    const pending = s.ready()
    s.close()
    resolve(Response.json({ access_token: 'late', refresh_token: 'late', expires_in: 120 }))
    await expect(pending).rejects.toThrow()
    expect(s.account).toBeUndefined()
    expect(validations).toBe(1)
  })
  it('rejects foreign inventory and selection', async () => {
    await login()
    await expect(
      s.getPage('clips', new URLSearchParams({ broadcaster_id: 'foreign' })),
    ).rejects.toThrow('your own channel')
    expect(reads).toBe(0)
    foreign = true
    await expect(firstClip(s)).rejects.toThrow('outside')
    await expect(
      new ExportReview(s, [{ broadcaster_id: 'foreign' } as Clip], 'both').check(),
    ).rejects.toThrow('your channel')
  })
  it('paces concurrent download checks and honors exhausted buckets even on success', async () => {
    await login()
    const params = new URLSearchParams({
      broadcaster_id: 'owner',
      editor_id: 'owner',
      clip_id: 'one',
    })
    const lookup = () => s.get('clips/downloads', params)
    const calls = vi.mocked(fetch).mock.calls
    const initial = calls.length
    const reset = Date.now() / 1000 + 3
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { data: [] },
        { headers: { 'Ratelimit-Remaining': '0', 'Ratelimit-Reset': String(reset) } },
      ),
    )
    const checks = Promise.all([lookup(), lookup(), lookup()])
    await vi.advanceTimersByTimeAsync(3099)
    expect(calls).toHaveLength(initial + 1)
    await vi.advanceTimersByTimeAsync(650)
    expect(calls).toHaveLength(initial + 2)
    await vi.advanceTimersByTimeAsync(1)
    await checks
    expect(calls).toHaveLength(initial + 3)
  })
  it.each(['pause', 'cancel'] as const)(
    'interrupts a signed link rate-limit wait on %s',
    async (action) => {
      await login()
      const clip = await firstClip(s)
      links = [{ clip_id: clip.id, landscape_download_url: 'https://example.test/clip' }]
      const engine = new ExportReview(s, [clip], 'landscape')
      await engine.check()
      vi.mocked(fetch)
        .mockResolvedValueOnce(new Response(null, { status: 403 }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
      const run = engine.send()
      await vi.advanceTimersByTimeAsync(1000)
      expect(vi.getTimerCount()).toBe(1)
      engine[action]()
      await run
      expect(vi.getTimerCount()).toBe(0)
      expect(engine.remaining).toHaveLength(1)
      expect(engine.phase).toBe(action === 'pause' ? 'paused' : 'canceled')
    },
  )
  it('uses the reset header and cancels rate-limit waits', async () => {
    await login()
    const reset = Math.floor(Date.now() / 1000) + 2
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { 'Ratelimit-Reset': String(reset) } }),
    )
    const pending = firstClip(s)
    await vi.advanceTimersByTimeAsync(2000)
    expect(reads).toBe(0)
    await vi.advanceTimersByTimeAsync(100)
    expect((await pending).id).toBe('one')

    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 429 }))
    const controller = new AbortController()
    const canceled = clipPage(s, { from: 0, to: Date.now() }, controller.signal)
    const rejected = expect(canceled).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(0)
    controller.abort()
    await rejected
    expect(reads).toBe(1)
  })
  it('rejects an inventory response after sign-out or session expiry', async () => {
    expires = 1_000_000
    for (const reason of ['sign-out', 'expiry']) {
      s = new TwitchSession(client)
      await login()
      let respond!: (r: Response) => void
      vi.mocked(fetch).mockReturnValueOnce(new Promise((resolve) => (respond = resolve)))
      const request = firstClip(s)
      const rejected = expect(request).rejects.toThrow()
      await vi.advanceTimersByTimeAsync(0)
      if (reason === 'expiry') vi.advanceTimersByTime(24 * 3600000)
      else s.close()
      respond(Response.json({ data: [{ id: 'late', broadcaster_id: 'owner' }] }))
      await rejected
      expect(s.account).toBeUndefined()
    }
  })
  it('separates unavailable formats from an omitted clip', async () => {
    await login()
    const clip = (await firstClip(s))!
    const review = new ExportReview(s, [clip], 'both')
    await review.check()
    expect(review.jobs.map((j) => j.availability)).toEqual(['Could not check', 'Could not check'])
    links = [
      {
        clip_id: 'one',
        landscape_download_url: null,
        portrait_download_url: 'https://media.example/portrait',
      },
    ]
    vi.advanceTimersByTime(650)
    await review.check()
    expect(review.jobs.map((j) => j.availability)).toEqual(['Unavailable', 'Ready'])
    links = []
    vi.advanceTimersByTime(650)
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 403 }))
    await review.send()
    expect(review.jobs.map((j) => j.availability)).toEqual(['Could not check', 'Could not check'])
    const calls = vi.mocked(fetch).mock.calls.length
    await review.send()
    expect(fetch).toHaveBeenCalledTimes(calls)
  })
})
