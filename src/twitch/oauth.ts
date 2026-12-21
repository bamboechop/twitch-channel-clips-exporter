export const scope = 'channel:manage:clips'
export const oauth = 'https://id.twitch.tv/oauth2/'
export const pendingKey = 'channel-clips.pkce'
export class SessionError extends Error {}
export class ServiceError extends Error {}
const encode = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)))
const redirect = () => location.origin + '/auth/callback'

export async function authorization(client: string, signal: AbortSignal) {
  if (!client) throw new ServiceError('Configure the public Twitch client ID and restart the app.')
  const state = random(),
    verifier = random()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  signal.throwIfAborted()
  try {
    sessionStorage.setItem(pendingKey, JSON.stringify({ state, verifier, time: Date.now() }))
  } catch {
    throw new ServiceError('Allow session storage for this site and sign in again.')
  }
  return (
    oauth +
    'authorize?' +
    new URLSearchParams({
      client_id: client,
      redirect_uri: redirect(),
      response_type: 'code',
      scope,
      state,
      code_challenge_method: 'S256',
      code_challenge: encode(new Uint8Array(digest)),
    })
  )
}
export function consumeCallback() {
  const params = new URLSearchParams(location.search)
  history.replaceState(null, '', '/')
  let pending
  try {
    const raw = sessionStorage.getItem(pendingKey)
    sessionStorage.removeItem(pendingKey)
    pending = JSON.parse(raw ?? 'null')
  } catch {
    throw new SessionError('Sign-in information is unavailable. Please try again.')
  }
  if (
    !pending?.state ||
    pending.state !== params.get('state') ||
    !pending.verifier ||
    !Number.isFinite(pending.time) ||
    Date.now() - pending.time >= 600000 ||
    pending.time > Date.now()
  )
    throw new SessionError('Sign-in expired or could not be verified. Please sign in again.')
  if (params.has('error'))
    throw new SessionError('Twitch did not grant access. Sign in when you are ready.')
  const code = params.get('code')
  if (!code) throw new SessionError('Missing authorization code. Please sign in again.')
  return {
    grant_type: 'authorization_code',
    code,
    code_verifier: String(pending.verifier),
    redirect_uri: redirect(),
  }
}
export async function tokenPair(
  client: string,
  params: Record<string, string>,
  signal: AbortSignal,
) {
  const res = await fetch(oauth + 'token', {
    method: 'POST',
    credentials: 'omit',
    cache: 'no-store',
    signal,
    body: new URLSearchParams({ ...params, client_id: client }),
  })
  if (res.status === 400 || res.status === 401)
    throw new SessionError('Authorization expired. Sign in again.')
  if (!res.ok) throw new ServiceError('Twitch authorization is unavailable. Please retry.')
  const data = await res.json()
  if (
    typeof data.access_token !== 'string' ||
    !data.access_token ||
    typeof data.refresh_token !== 'string' ||
    !data.refresh_token ||
    !(data.expires_in > 0)
  )
    throw new SessionError('Incomplete Twitch authorization. Sign in again.')
  return {
    access: data.access_token as string,
    refresh: data.refresh_token as string,
    expires: Date.now() + Number(data.expires_in) * 1000,
  }
}
