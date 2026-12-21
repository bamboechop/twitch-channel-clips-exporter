import type { TwitchSession } from '../twitch/session'
import type { Clip } from '../library/clips'
import { download, RejectedLink, type Orientation } from '../files/download'
import { ServiceError } from '../twitch/oauth'
interface Links {
  clip_id: string
  landscape_download_url: string | null
  portrait_download_url: string | null
}
export class ExportReview {
  #links = new Map<Orientation, string>()
  constructor(
    private readonly session: TwitchSession,
    readonly clip: Clip,
  ) {}
  async check() {
    const id = this.session.account!.id
    if (this.clip.broadcaster_id !== id) throw new ServiceError('Choose a clip from your channel.')
    this.#links.clear()
    const rows = await this.session.get<Links>(
      'clips/downloads',
      new URLSearchParams({ broadcaster_id: id, editor_id: id, clip_id: this.clip.id }),
    )
    const row = rows.find((r) => r.clip_id === this.clip.id)
    if (!row) throw new ServiceError('Twitch omitted this clip. Check availability again.')
    for (const format of ['landscape', 'portrait'] as const) {
      const url = row[`${format}_download_url`]
      if (url === null) continue
      if (typeof url !== 'string' || !url.startsWith('https://'))
        throw new ServiceError('Twitch returned an unexpected media link. Retry the check.')
      this.#links.set(format, url)
    }
    return [...this.#links.keys()]
  }
  async send(format: Orientation) {
    for (let attempt = 0; ; attempt++) {
      await this.session.ready()
      const url = this.#links.get(format)
      if (!url) throw new ServiceError('This format is unavailable. Go back and choose another.')
      try {
        return await download(this.clip, format, url, this.session.signal, () =>
          this.session.ready(),
        )
      } catch (e) {
        if (attempt || !(e instanceof RejectedLink)) throw e
        await this.check()
      }
    }
  }
}
