import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const origin = 'https://clips.bamboechop.at'
const website = '00000000-0000-4000-8000-000000000001'
const send = vi.fn()

beforeEach(() => {
  vi.resetModules()
  send.mockReset()
  vi.stubGlobal('fetch', send)
  vi.stubGlobal('location', new URL(origin + '/?code=private&state=secret#token'))
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', website)
  vi.stubEnv('PROD', true)
  vi.stubEnv('MODE', 'production')
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it.each([
  [false, 'development', origin, website],
  [true, 'test', origin, website],
  [true, 'production', origin, undefined],
  [true, 'production', origin, '  '],
  [true, 'production', 'http://localhost:5174', website],
  [true, 'production', 'http://clips.bamboechop.at', website],
  [true, 'production', origin + ':8443', website],
  [true, 'production', origin + '.example', website],
  [true, 'production', origin + '/other', website],
] as const)('skips PROD=%s mode=%s on %s with ID %s', async (prod, mode, url, id) => {
  vi.stubEnv('PROD', prod)
  vi.stubEnv('MODE', mode)
  vi.stubEnv('VITE_UMAMI_WEBSITE_ID', id)
  vi.stubGlobal('location', new URL(url))
  const { countPageview } = await import('./analytics')
  await countPageview()
  expect(send).not.toHaveBeenCalled()
})

it('only sends the fixed pageview once, without credentials or a referrer', async () => {
  const { countPageview } = await import('./analytics')
  await Promise.all([countPageview(), countPageview()])
  expect(send).toHaveBeenCalledExactlyOnceWith('https://insights.bamboechop.at/api/send', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'event',
      payload: { website, hostname: 'clips.bamboechop.at', url: '/' },
    }),
  })
})

it('never counts a cleaned callback on a second invocation', async () => {
  vi.stubGlobal('location', new URL(origin + '/auth/callback'))
  const { countPageview } = await import('./analytics')
  await countPageview()
  location.pathname = '/'
  await countPageview()
  expect(send).not.toHaveBeenCalled()
})

it('ignores a blocked request without retries', async () => {
  send.mockRejectedValue(new TypeError())
  const { countPageview } = await import('./analytics')
  await countPageview()
  await countPageview()
  expect(send).toHaveBeenCalledTimes(1)
})
