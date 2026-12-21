import { afterEach, expect, it, vi } from 'vitest'
import { authorization, consumeCallback } from './oauth'

afterEach(() => vi.unstubAllGlobals())

it.each(['http://localhost:5173', 'https://clips.bamboechop.at'])(
  'uses the registered callback at %s for authorization and exchange',
  async (origin) => {
    const location = new URL(origin + '/?ignored=yes#private')
    const storage = new Map<string, string>()
    vi.stubGlobal('location', location)
    vi.stubGlobal('sessionStorage', {
      getItem: storage.get.bind(storage),
      setItem: storage.set.bind(storage),
      removeItem: storage.delete.bind(storage),
    })
    const replaceState = vi.fn()
    vi.stubGlobal('history', { replaceState })
    const { searchParams } = new URL(
      await authorization('test-client', new AbortController().signal),
    )
    const callback = origin + '/auth/callback'
    expect(searchParams.get('redirect_uri')).toBe(callback)
    location.href = callback + '?code=sample&state=' + searchParams.get('state')
    expect(consumeCallback().redirect_uri).toBe(callback)
    expect(replaceState).toHaveBeenCalledWith(null, '', '/')
    expect(storage.size).toBe(0)
  },
)
