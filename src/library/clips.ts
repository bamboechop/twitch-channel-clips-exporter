import type { TwitchSession } from '../twitch/session'
import { ServiceError } from '../twitch/oauth'
export interface Clip {
  id: string
  broadcaster_id: string
  title: string
  creator_name: string
  thumbnail_url: string
  created_at: string
  duration: number
  view_count: number
}
export async function firstClip(session: TwitchSession) {
  const id = session.account!.id
  const clips = await session.get<Clip>(
    'clips',
    new URLSearchParams({ broadcaster_id: id, first: '1' }),
  )
  if (clips.some((c) => c.broadcaster_id !== id || !c.id))
    throw new ServiceError('Twitch returned a clip outside your channel. Reload the library.')
  return clips[0] ?? null
}
