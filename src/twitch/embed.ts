import type { Clip } from '../library/clips'

export function clipEmbed(clip: Clip, location: Pick<Location, 'hostname' | 'protocol'>) {
  const { hostname, protocol } = location
  if (protocol !== 'https:' && hostname !== 'localhost') return
  const url = new URL('https://clips.twitch.tv/embed')
  url.searchParams.set('clip', clip.id)
  url.searchParams.set('parent', hostname)
  url.searchParams.set('autoplay', 'false')
  return url.href
}

export function clipLink(clip: Clip) {
  try {
    const url = new URL(clip.url)
    if (
      url.protocol === 'https:' &&
      ['clips.twitch.tv', 'www.twitch.tv', 'twitch.tv'].includes(url.hostname)
    )
      return url.href
  } catch {
    // Older or incomplete metadata can omit the canonical URL.
  }
  return 'https://clips.twitch.tv/' + encodeURIComponent(clip.id)
}
