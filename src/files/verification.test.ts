import { expect, it, vi } from 'vitest'
import { fingerprint } from './download'
import { reconcile } from './verification'
const file = (name: string, body = 'abc') => new File([body], name)
const receipt = async (filename: string) => ({
  filename,
  size: 3,
  hash: await fingerprint(file(filename)),
})
it('uses a physical copy only once, prioritizes named copies and accepts browser suffixes', async () => {
  const receipts = await Promise.all(['a', 'b', 'c', 'd'].map(receipt))
  const renamed = file('new name')
  const other = file('extra', '12345')
  const read = vi.spyOn(other, 'arrayBuffer')
  const result = await reconcile(
    receipts,
    [renamed, renamed, file('a'), file('a (1).mp4'), other],
    new AbortController().signal,
  )
  expect(receipts.map((r) => result.get(r))).toEqual([
    'Verified',
    'Verified',
    'Verified',
    'Missing',
  ])
  expect(read).not.toHaveBeenCalled()
  expect(
    (await reconcile(receipts, [file('d')], new AbortController().signal)).get(receipts[3]),
  ).toBe('Verified')
})
it('separates missing and named but mismatched files, including incorrect sizes', async () => {
  const receipts = await Promise.all(['a', 'b', 'c'].map(receipt))
  const result = await reconcile(
    receipts,
    [file('a', 'xyz'), file('b', ''), file('extra', 'xyz')],
    new AbortController().signal,
  )
  expect(receipts.map((r) => result.get(r))).toEqual(['Mismatch', 'Mismatch', 'Missing'])
})
it('rejects incomplete scans without publishing partial results', async () => {
  const bad = file('b')
  vi.spyOn(bad, 'arrayBuffer').mockRejectedValue(Error())
  const a = new AbortController()
  const receipts = [await receipt('a'), await receipt('b')]
  await expect(reconcile(receipts, [file('a'), bad], a.signal)).rejects.toThrow('unreadable')
  await expect(
    reconcile(receipts, [file('a'), bad], a.signal, (n) => {
      if (n) a.abort()
    }),
  ).rejects.toThrow()
})
