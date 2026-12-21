import type { TwitchSession } from './session'
import { ServiceError } from './oauth'
import type { Clip } from '../library/clips'

interface Entry {
  clip_id: string
  landscape_download_url?: unknown
  portrait_download_url?: unknown
}

// null is an explicit negative. undefined leaves this orientation retryable.
function link(value: unknown) {
  if (value === null) return null
  if (
    typeof value !== 'string' ||
    !/^https:\/\//i.test(value) ||
    /\s/.test(value) ||
    !URL.canParse(value)
  )
    return
  const url = new URL(value)
  if (!url.username && !url.password) return value
}
export async function downloadLinks(
  session: TwitchSession,
  clips: readonly Clip[],
  signal: AbortSignal,
) {
  session.guard()
  const id = session.account?.id
  if (
    !id ||
    !clips.length ||
    clips.length > 10 ||
    clips.some((c) => c.broadcaster_id !== id || !c.id)
  )
    throw new ServiceError('Choose up to ten clips from your channel.')
  const params = new URLSearchParams({ broadcaster_id: id, editor_id: id })
  for (const clip of clips) params.append('clip_id', clip.id)
  const data = await session.get<Entry>('clips/downloads', params, signal)
  const entries = new Map(data.filter((row) => row?.clip_id).map((row) => [row.clip_id, row]))
  return new Map(
    clips.map(({ id }) => {
      const row = entries.get(id)
      return [
        id,
        {
          landscape: link(row?.landscape_download_url),
          portrait: link(row?.portrait_download_url),
        },
      ]
    }),
  )
}
