import type { LibraryClip } from '../../src/library/clips'

export function clip(index: number, patch: Partial<LibraryClip> = {}): LibraryClip {
  const id = 'clip-' + String(index).padStart(4, '0')
  return {
    id,
    broadcaster_id: 'owner',
    title: 'Highlight ' + String(index).padStart(3, '0'),
    creator_id: 'creator-' + (index % 8),
    creator_name: 'Creator ' + (index % 8),
    created_at: new Date(Date.UTC(2025, 0, 1, 0, index)).toISOString(),
    duration: 10 + (index % 50),
    thumbnail_url: '/clapperboard.svg',
    game_id: 'game-' + (index % 7),
    game: 'Game ' + (index % 7),
    language: index % 2 ? 'en' : 'de',
    view_count: index * 10,
    is_featured: index % 3 === 0,
    url: 'https://clips.twitch.tv/' + id,
    embed_url: 'https://clips.twitch.tv/embed?clip=' + id,
    ...patch,
  }
}
