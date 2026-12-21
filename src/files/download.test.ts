import { it, expect, vi, afterEach } from 'vitest'
import type { Clip } from '../library/clips'
import { filename, download, verify, fingerprint } from './download'
const clip = { id: 'a', title: 'bad?title', created_at: '2026-01-01T10:20:30Z' } as Clip
afterEach(() => vi.unstubAllGlobals())
it('sanitizes provided and generated filenames', () => {
  expect(filename(clip, 'landscape', 'attachment; filename="CON.mp4"')).toBe('_CON.mp4')
  expect(filename(clip, 'portrait', null)).toBe('2026-01-01_10_20_30 - bad_title - a_portrait.mp4')
  expect(filename(clip, 'portrait', 'filename="../evil.mp4"')).not.toMatch(/[\\/]/)
})
it('requires both file size and content, independent of the local name', async () => {
  const file = new File(['abc'], 'renamed.mp4')
  const receipt = { filename: 'original.mp4', size: 3, hash: await fingerprint(file) }
  expect(await verify(file, receipt)).toBe(true)
  expect(await verify(new File(['xyz'], 'original.mp4'), receipt)).toBe(false)
  expect(await verify(new File([], 'empty'), receipt)).toBe(false)
})
it('explains a failed local file read and allows a later verification', async () => {
  const file = new File(['abc'], 'saved.mp4')
  const receipt = { filename: file.name, size: file.size, hash: await fingerprint(file) }
  vi.spyOn(file, 'arrayBuffer').mockRejectedValueOnce(
    new DOMException('Unreadable', 'NotReadableError'),
  )
  await expect(verify(file, receipt)).rejects.toThrow('Could not read the file')
  expect(await verify(file, receipt)).toBe(true)
})
it.each([new Response(null, { status: 500 }), new Response('not video')])(
  'rejects failed and incomplete media transfers',
  async (response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
    await expect(
      download(
        clip,
        'landscape',
        'https://media.example/file',
        new AbortController().signal,
        async () => {},
      ),
    ).rejects.toThrow()
  },
)

it('bounds multibyte names and decodes exposed UTF-8 filenames', () => {
  const name = filename({ ...clip, title: '🌙'.repeat(100) }, 'portrait', null)
  expect(new TextEncoder().encode(name).length).toBeLessThan(230)
  expect(name.endsWith('a_portrait.mp4')).toBe(true)
  expect(filename(clip, 'landscape', "filename*=UTF-8''Movie%20night.mp4")).toBe('Movie night.mp4')
})
it('rejects a truncated stream before handoff and reports observed bytes', async () => {
  const progress = vi.fn()
  const ready = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('0000ftyp', { headers: { 'Content-Length': '25' } })),
  )
  await expect(
    download(
      clip,
      'landscape',
      'https://example.test/clip',
      new AbortController().signal,
      ready,
      undefined,
      progress,
    ),
  ).rejects.toThrow('Incomplete')
  expect(progress).toHaveBeenCalledWith(8, 25)
  expect(ready).not.toHaveBeenCalled()
  expect(fetch).toHaveBeenCalledWith(
    'https://example.test/clip',
    expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }),
  )
})
