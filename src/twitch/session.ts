import { oauth, scope, SessionError, ServiceError, tokenPair } from './oauth'
import { delay } from './delay'
const hour = 3600000
type HelixPath = 'clips' | 'clips/downloads' | 'users' | 'games'
type HelixPage<T> = { data: T[]; pagination?: { cursor?: string } }
// A caller may stop waiting without canceling a shared token rotation or validation.
function shared(task: Promise<void>, signal?: AbortSignal) {
  if (!signal) return task
  return new Promise<void>((resolve, reject) => {
    const stop = () => reject(signal.reason)
    signal.addEventListener('abort', stop, { once: true })
    task.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
    if (signal.aborted) stop()
  })
}
export class TwitchSession {
  readonly #controller = new AbortController()
  readonly signal = this.#controller.signal
  #pair?: Awaited<ReturnType<typeof tokenPair>>
  #account?: { id: string; login: string }
  #validated = 0
  #deadline = 0
  #nextLookup = 0
  #rateReset = 0
  #checking?: Promise<void>
  #renewing?: Promise<void>
  constructor(private readonly client: string) {}
  get account() {
    return this.#account
  }
  get deadline() {
    return this.#deadline
  }
  close(reason?: SessionError) {
    this.#controller.abort(reason)
    this.#pair = undefined
    this.#account = undefined
  }
  guard() {
    this.signal.throwIfAborted()
    if (this.#deadline && Date.now() >= this.#deadline)
      this.fail('Your 24-hour session ended. Sign in again.')
  }
  private fail(message: string): never {
    const error = new SessionError(message)
    this.close(error)
    throw error
  }
  async login(grant: Record<string, string>) {
    const pair = await tokenPair(this.client, grant, this.signal)
    this.guard()
    this.#pair = pair
    await this.validate(pair.access)
    this.guard()
    this.#deadline = Date.now() + 24 * hour
  }
  private async validate(access: string) {
    const res = await fetch(oauth + 'validate', {
      headers: { Authorization: 'OAuth ' + access },
      signal: this.signal,
      cache: 'no-store',
      credentials: 'omit',
    })
    if (res.status === 401) this.fail('Twitch authorization ended. Sign in again.')
    if (!res.ok)
      throw new ServiceError('Could not validate your session. Check your connection and retry.')
    const data = await res.json()
    this.guard()
    if (
      data.client_id !== this.client ||
      typeof data.user_id !== 'string' ||
      !data.user_id ||
      !Array.isArray(data.scopes) ||
      !data.scopes.includes(scope) ||
      (this.#account && data.user_id !== this.#account.id)
    )
      this.fail('Account or clip permission changed. Sign in again.')
    this.#account = { id: data.user_id, login: data.login || data.user_id }
    this.#validated = Date.now()
  }
  private renew() {
    if (!this.#renewing)
      this.#renewing = this.rotate().finally(() => {
        this.#renewing = undefined
      })
    return this.#renewing
  }
  private async rotate() {
    try {
      const pair = await tokenPair(
        this.client,
        { grant_type: 'refresh_token', refresh_token: this.#pair!.refresh },
        this.signal,
      )
      this.guard()
      this.#pair = pair
      this.#validated = 0
      await this.validate(pair.access)
    } catch (e) {
      if (e instanceof SessionError) this.close(e)
      throw e
    }
  }
  async ready(forceValidation = false, signal?: AbortSignal) {
    this.guard()
    signal?.throwIfAborted()
    if (this.#renewing) await shared(this.#renewing, signal)
    else if (Date.now() >= this.#pair!.expires) await shared(this.renew(), signal)
    else if (
      forceValidation ||
      this.#checking ||
      !this.#validated ||
      Date.now() - this.#validated >= hour
    ) {
      this.#checking ??= this.validate(this.#pair!.access).finally(() => {
        this.#checking = undefined
      })
      await shared(this.#checking, signal)
    }
    this.guard()
  }
  async get<T>(path: HelixPath, params: URLSearchParams, signal?: AbortSignal): Promise<T[]> {
    return (await this.getPage<T>(path, params, signal)).data
  }
  async getPage<T>(
    path: HelixPath,
    params: URLSearchParams,
    cancel?: AbortSignal,
  ): Promise<HelixPage<T>> {
    const signal = cancel ? AbortSignal.any([cancel, this.signal]) : this.signal
    this.guard()
    if (
      (path === 'clips' || path === 'clips/downloads') &&
      (!this.#account ||
        params.getAll('broadcaster_id').length !== 1 ||
        params.get('broadcaster_id') !== this.#account.id ||
        params.has('id') ||
        params.has('game_id') ||
        (path === 'clips/downloads' &&
          (params.getAll('editor_id').length !== 1 ||
            params.get('editor_id') !== this.#account.id)))
    )
      throw new ServiceError('Choose clips from your own channel.')
    if (path === 'users' && params.size)
      throw new ServiceError('Only the signed-in Twitch channel can be loaded.')
    const url = 'https://api.twitch.tv/helix/' + path + '?' + params
    let replayed = false,
      retries = 0
    for (;;) {
      this.guard()
      signal.throwIfAborted()
      await this.ready(false, signal)
      signal.throwIfAborted()
      // Recheck after a wait or validation. Reserve the actual dispatch time.
      const now = Date.now()
      const start = Math.max(this.#rateReset, path === 'clips/downloads' ? this.#nextLookup : 0)
      if (start > now) {
        await delay(Math.min(start - now, 60000), signal)
        continue
      }
      if (path === 'clips/downloads') this.#nextLookup = now + 650
      const access = this.#pair!.access
      let res: Response
      try {
        res = await fetch(url, {
          headers: { Authorization: 'Bearer ' + access, 'Client-Id': this.client },
          signal,
          credentials: 'omit',
          cache: 'no-store',
        })
      } catch (error) {
        signal.throwIfAborted()
        if (!(error instanceof TypeError) || retries >= 2)
          throw new ServiceError('Could not reach Twitch. Check your connection and retry.')
        await delay(1000 * ++retries, signal)
        continue
      }
      this.guard()
      signal.throwIfAborted()
      const reset = Number(res.headers.get('ratelimit-reset')) * 1000
      if (res.status === 429 || res.headers.get('ratelimit-remaining') === '0') {
        this.#rateReset = Math.max(
          this.#rateReset,
          Number.isFinite(reset) && reset > Date.now() ? reset + 100 : Date.now() + 60000,
        )
      }
      if (res.status === 401) {
        if (replayed) this.fail('Twitch authorization ended. Sign in again.')
        replayed = true
        if (access === this.#pair!.access) await shared(this.renew(), signal)
        continue
      }
      if (!res.ok) {
        if (retries < 2 && (res.status === 429 || res.status >= 500)) {
          retries++
          if (res.status !== 429) await delay(1000 * retries, signal)
          continue
        }
        throw new ServiceError(
          res.status === 429
            ? 'Twitch is limiting requests. Wait a minute and retry.'
            : res.status === 403
              ? 'Twitch refused access. Check your channel permissions or sign in again.'
              : 'Twitch could not complete this request. Please retry.',
        )
      }
      const body = await res.json()
      this.guard()
      signal.throwIfAborted()
      if (!Array.isArray(body?.data))
        throw new ServiceError('Unexpected Twitch response. Please retry.')
      return body
    }
  }
}
