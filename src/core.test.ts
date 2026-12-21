import { test, expect } from 'vitest'
import { scan, type Clip } from './twitch'
import { fingerprint, reconcile, lookup, filename, type Job } from './files'
const clip = { id: 'one', title: 'a / title?', created_at: '2025-01-01T00:02:00Z' } as Clip
const row = (): Job => ({ clip, format: 'portrait', status: 'Ready' })
test('overlapping dense ranges are split and deduplicated', async () => {
  const start = Date.parse('2025-01-01T00:00:00Z')
  let calls = 0
  const result = await scan(
    start,
    start + 300000,
    async () => {
      calls++
      return { data: Array(calls === 1 ? 800 : 1).fill(clip) }
    },
    () => {},
  )
  expect(calls).toBe(3)
  expect(result).toEqual({ clips: [clip], incomplete: false })
})
test('unresolvable cursor loop is visible', async () => {
  const start = Date.parse(clip.created_at)
  const result = await scan(
    start,
    start + 60000,
    async () => ({ data: [clip], pagination: { cursor: 'stuck' } }),
    () => {},
  )
  expect(result.incomplete).toBe(true)
})
test('missing clip and unavailable portrait are separate outcomes', () => {
  const j = row()
  lookup(j, [])
  expect(j.status).toBe('Failed')
  lookup(j, [
    {
      clip_id: 'one',
      portrait_download_url: null,
      landscape_download_url: 'https://mock.invalid/file',
    },
  ])
  expect(j.status).toBe('Unavailable')
  expect(j.url).toBeUndefined()
})
test('safe filenames and Twitch names', () => {
  expect(filename(row(), null)).toBe('2025-01-01_00-02-00 - a _ title_ - one_portrait.mp4')
  expect(filename(row(), 'attachment; filename="twitch.mp4"')).toBe('twitch.mp4')
})
test('verification detects corrupted, renamed and duplicate files without uploading', async () => {
  const file = new File(['abc'], 'renamed.mp4')
  const j: Job = { ...row(), status: 'Requested', hash: await fingerprint(file), bytes: 3 }
  const duplicate = { ...j }
  await reconcile([j, duplicate], [new File(['xyz'], 'same-size.mp4'), file])
  expect(j.status).toBe('Verified')
  expect(duplicate.status).toBe('Missing')
})
