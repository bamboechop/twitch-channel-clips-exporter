export interface Clip {
  id: string
  broadcaster_id: string
  title: string
  creator_id: string
  creator_name: string
  game_id: string
  language: string
  thumbnail_url: string
  created_at: string
  duration: number
  view_count: number
  is_featured: boolean
  url: string
  embed_url: string
}

export type LibraryClip = Clip & { game: string | null }
export const clipTitle = (clip: Clip) => clip.title || 'Untitled clip'
export const creatorName = (clip: Clip) => clip.creator_name || 'Unknown creator'
export const gameName = (clip: LibraryClip) => clip.game ?? 'Unknown game'
export const clipDate = (clip: Clip) => dateFormat.format(Date.parse(clip.created_at))
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })
export function clipDuration(clip: Clip) {
  if (!Number.isFinite(clip.duration) || clip.duration < 0) return '—'
  const seconds = Math.round(clip.duration)
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}
