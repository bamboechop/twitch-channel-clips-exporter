import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TwitchSession } from './session'
import { scope } from './oauth'
import { firstClip, type Clip } from '../library/clips'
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
            { id: 'one', broadcaster_id: foreign ? 'foreign' : 'owner', creator_name: 'viewer' },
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
    foreign = true
    await expect(firstClip(s)).rejects.toThrow('outside')
    await expect(
      new ExportReview(s, { broadcaster_id: 'foreign' } as Clip).check(),
    ).rejects.toThrow('your channel')
  })
  it('separates unavailable formats from an omitted clip', async () => {
    await login()
    const clip = (await firstClip(s))!
    const review = new ExportReview(s, clip)
    await expect(review.check()).rejects.toThrow('omitted')
    links = [
      {
        clip_id: 'one',
        landscape_download_url: null,
        portrait_download_url: 'https://media.example/portrait',
      },
    ]
    vi.advanceTimersByTime(650)
    expect(await review.check()).toEqual(['portrait'])
    links = []
    vi.advanceTimersByTime(650)
    await expect(review.check()).rejects.toThrow('omitted')
    expect(review.formats).toBeUndefined()
    await expect(review.send('portrait')).rejects.toThrow('unavailable')
  })
})
