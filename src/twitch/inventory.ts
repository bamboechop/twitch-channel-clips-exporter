import type { Clip } from '../library/clips'
import { ServiceError, SessionError } from './oauth'
import type { TwitchSession } from './session'

const minute = 60_000
export type Window = { from: number; to: number }
export type ClipPage = { data: Clip[]; cursor?: string }
export type ScanIssue = Window & { message: string }

export async function scanWindows(
  windows: Window[],
  read: (window: Window, cursor?: string) => Promise<ClipPage>,
  signal: AbortSignal,
  collect: (clips: Clip[]) => void,
): Promise<ScanIssue[]> {
  const remaining = [...windows]
  const issues: ScanIssue[] = []
  while (remaining.length) {
    signal.throwIfAborted()
    const window = remaining.pop()!
    const lower = Math.floor(window.from / minute) * minute
    // Include the last minute even when Helix treats the end as exclusive.
    const upper = (Math.floor(window.to / minute) + 1) * minute
    const seen = new Set<string>()
    let cursor: string | undefined
    let count = 0
    try {
      do {
        const page = await read({ from: lower, to: upper }, cursor)
        signal.throwIfAborted()
        collect(
          page.data.filter((clip) => {
            const time = Date.parse(clip.created_at)
            return time >= window.from && time <= window.to
          }),
        )
        count += page.data.length
        cursor = page.cursor
        if (cursor && (seen.has(cursor) || seen.size >= 9)) {
          issues.push({
            ...window,
            message: seen.has(cursor)
              ? 'Twitch repeated a page of results.'
              : 'Twitch returned inconsistent pagination.',
          })
          break
        }
        if (count >= 800) {
          const middle = Math.floor((lower + (upper - lower) / 2) / minute) * minute
          if (middle > window.from && middle <= window.to && upper - lower > minute) {
            // The older query rounds its upper bound out to the shared minute.
            remaining.push({ from: window.from, to: middle - 1 }, { from: middle, to: window.to })
          } else {
            issues.push({
              ...window,
              message: 'Too many clips fall within one Twitch time window.',
            })
          }
          break
        }
        if (cursor) seen.add(cursor)
      } while (cursor)
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof SessionError) throw error
      issues.push({
        ...window,
        message: error instanceof ServiceError ? error.message : 'Check your connection and retry.',
      })
    }
  }
  return issues
}

export async function accountStart(session: TwitchSession, signal: AbortSignal) {
  const [user] = await session.get<{ id: string; created_at: string }>(
    'users',
    new URLSearchParams(),
    signal,
  )
  const start = Date.parse(user?.created_at)
  if (user?.id !== session.account?.id || !Number.isFinite(start))
    throw new ServiceError('Could not read the creation date of your Twitch channel.')
  return start
}

export async function clipPage(
  session: TwitchSession,
  window: Window,
  signal: AbortSignal,
  cursor?: string,
): Promise<ClipPage> {
  const id = session.account?.id
  if (!id) throw new SessionError('Sign in to load your clips.')
  const params = new URLSearchParams({
    broadcaster_id: id,
    first: '100',
    started_at: new Date(window.from).toISOString(),
    ended_at: new Date(window.to).toISOString(),
  })
  if (cursor) params.set('after', cursor)
  const page = await session.getPage<Clip>('clips', params, signal)
  if (
    page.data.some((clip) => clip.broadcaster_id !== id || typeof clip.id !== 'string' || !clip.id)
  )
    throw new ServiceError('Twitch returned a clip outside your channel. Retry the library.')
  if (page.data.some((clip) => !Number.isFinite(Date.parse(clip.created_at))))
    throw new ServiceError('Twitch returned a clip with an invalid creation date.')
  return { data: page.data, cursor: page.pagination?.cursor }
}

export async function resolveGames(
  session: TwitchSession,
  ids: string[],
  cache: Map<string, string>,
  signal: AbortSignal,
) {
  const pending = [...new Set(ids)].filter((id) => id && !cache.has(id))
  let failed = false
  for (let offset = 0; offset < pending.length; offset += 100) {
    const batch = pending.slice(offset, offset + 100)
    try {
      const games = await session.get<{ id: string; name: string }>(
        'games',
        new URLSearchParams(batch.map((id) => ['id', id])),
        signal,
      )
      const names = new Map(games.map((game) => [game.id, game.name]))
      for (const id of batch) cache.set(id, names.get(id) || 'Unknown game')
    } catch (error) {
      signal.throwIfAborted()
      if (error instanceof SessionError) throw error
      failed = true
    }
  }
  return failed
}
