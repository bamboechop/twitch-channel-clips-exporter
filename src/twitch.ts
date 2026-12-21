export const redirect = 'http://localhost:5173/auth/callback'
const oauth = 'https://id.twitch.tv/oauth2/'
const scope = 'channel:manage:clips'
const key = 'pending-pkce'
export interface Clip {
  id: string
  broadcaster_id: string
  title: string
  creator_name: string
  created_at: string
  view_count: number
  duration: number
  thumbnail_url: string
  url: string
}
export interface Links {
  clip_id: string
  landscape_download_url: string | null
  portrait_download_url: string | null
}
type Owner = { client_id: string; user_id: string; login: string; scopes: string[] }
type Page<T> = { data: T[]; pagination?: { cursor?: string } }

function encode(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))
export async function connect(client: string) {
  if (location.origin !== new URL(redirect).origin)
    throw Error('Open http://localhost:5173/ to sign in.')
  if (!/^[a-zA-Z0-9]{10,80}$/.test(client))
    throw Error('Enter the public Client ID shown under Manage.')
  const verifier = random(),
    state = random()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  sessionStorage.setItem(key, JSON.stringify({ state, verifier, client, time: Date.now() }))
  location.assign(
    oauth +
      'authorize?' +
      new URLSearchParams({
        response_type: 'code',
        client_id: client,
        redirect_uri: redirect,
        scope,
        state,
        code_challenge_method: 'S256',
        code_challenge: encode(new Uint8Array(digest)),
      }),
  )
}

export async function callback() {
  const params = new URLSearchParams(location.search)
  history.replaceState(null, '', '/')
  const saved = sessionStorage.getItem(key)
  sessionStorage.removeItem(key)
  if (params.has('error')) throw Error('Twitch did not grant access. You can try again.')
  const pending = JSON.parse(saved || 'null')
  const code = params.get('code')
  if (
    !code ||
    !pending?.state ||
    pending.state !== params.get('state') ||
    Date.now() - pending.time > 600000
  )
    throw Error('Login expired or could not be verified. Please sign in again.')
  const res = await fetch(oauth + 'token', {
    method: 'POST',
    credentials: 'omit',
    body: new URLSearchParams({
      client_id: pending.client,
      code,
      code_verifier: pending.verifier,
      redirect_uri: redirect,
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok)
    throw Error(
      'Token exchange failed (' + res.status + '). Check Public client type and redirect URL.',
    )
  const token = (await res.json()).access_token
  if (!token) throw Error('Twitch did not issue an access token.')
  return new Twitch(pending.client, token)
}

export function delay(ms: number, signal: AbortSignal) {
  signal.throwIfAborted()
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, ms)
    function cancel() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

export class Twitch {
  #token: string
  #nextLookup = 0
  owner?: Owner
  constructor(
    readonly client: string,
    token: string,
  ) {
    this.#token = token
  }
  async validate(signal: AbortSignal) {
    const res = await fetch(oauth + 'validate', {
      headers: { Authorization: 'OAuth ' + this.#token },
      signal,
      credentials: 'omit',
    })
    if (!res.ok) throw Error('Twitch session could not be validated. Sign in again.')
    const owner: Owner = await res.json()
    if (
      owner.client_id !== this.client ||
      !owner.user_id ||
      !owner.scopes?.includes(scope) ||
      (this.owner && this.owner.user_id !== owner.user_id)
    )
      throw Error('Account or permission mismatch. Sign in again.')
    this.owner = owner
    return owner
  }
  async #get<T>(path: string, params: URLSearchParams, signal: AbortSignal): Promise<Page<T>> {
    for (let i = 0; ; i++) {
      if (path === 'clips/downloads') {
        if (this.#nextLookup > Date.now()) await delay(this.#nextLookup - Date.now(), signal)
        this.#nextLookup = Date.now() + 650
      }
      const res = await fetch('https://api.twitch.tv/helix/' + path + '?' + params, {
        signal,
        credentials: 'omit',
        headers: { Authorization: 'Bearer ' + this.#token, 'Client-Id': this.client },
      })
      if (res.ok) return res.json()
      if (res.status === 401) throw new SessionExpired('Session expired. Sign in again.')
      if (i >= 2 || (res.status !== 429 && res.status < 500))
        throw Error('Twitch ' + path + ' returned HTTP ' + res.status)
      const wait = Number(res.headers.get('ratelimit-reset')) * 1000 - Date.now()
      await delay(res.status === 429 ? (wait > 0 ? wait + 500 : 61000) : 1000 * 2 ** i, signal)
    }
  }
  async library(signal: AbortSignal, progress: (n: number) => void) {
    const broadcaster_id = this.owner!.user_id
    const account = await this.#get<{ created_at: string }>('users', new URLSearchParams(), signal)
    const start = Date.parse(account.data[0].created_at)
    if (!Number.isFinite(start)) throw Error('Missing account creation time.')
    return scan(
      start,
      Date.now(),
      async (from, to, cursor) => {
        const params = new URLSearchParams({
          broadcaster_id,
          first: '100',
          started_at: new Date(from).toISOString(),
          ended_at: new Date(to).toISOString(),
        })
        if (cursor) params.set('after', cursor)
        const page = await this.#get<Clip>('clips', params, signal)
        if (page.data.some((c) => c.broadcaster_id !== broadcaster_id))
          throw Error('Unexpected channel in response.')
        return page
      },
      progress,
    )
  }
  async links(clips: Clip[], signal: AbortSignal) {
    const id = this.owner!.user_id
    if (!clips.length || clips.length > 10 || clips.some((c) => c.broadcaster_id !== id))
      throw Error('Invalid clip selection.')
    const params = new URLSearchParams({ broadcaster_id: id, editor_id: id })
    clips.forEach((c) => params.append('clip_id', c.id))
    return (await this.#get<Links>('clips/downloads', params, signal)).data
  }
}
export class SessionExpired extends Error {}

export async function scan(
  start: number,
  end: number,
  page: (from: number, to: number, cursor?: string) => Promise<Page<Clip>>,
  progress: (n: number) => void,
) {
  const minute = 60000
  const windows = [[Math.floor(start / minute) * minute, Math.ceil(end / minute) * minute]]
  const found = new Map<string, Clip>()
  let incomplete = false
  while (windows.length) {
    const [from, to] = windows.pop()!
    const seen = new Set<string>()
    let cursor: string | undefined,
      count = 0
    do {
      const result = await page(from, to, cursor)
      for (const clip of result.data) {
        const date = Date.parse(clip.created_at)
        if (date >= start && date <= end) found.set(clip.id, clip)
      }
      progress(found.size)
      count += result.data.length
      cursor = result.pagination?.cursor
      if (count >= 800 || (cursor && seen.has(cursor))) {
        const mid = Math.floor((from + to) / 2 / minute) * minute
        if (to - from <= 2 * minute) incomplete = true
        else windows.push([from, mid + minute], [mid, to])
        break
      }
      if (cursor) seen.add(cursor)
    } while (cursor)
  }
  return {
    clips: [...found.values()].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    incomplete,
  }
}
