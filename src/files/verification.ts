import { fingerprint, type Receipt } from './download'
import { ServiceError } from '../twitch/oauth'

export type Verification = 'Unchecked' | 'Verified' | 'Missing' | 'Mismatch' | 'Unreadable'

export async function folderFiles(folder: FileSystemDirectoryHandle, signal: AbortSignal) {
  const files: File[] = []
  try {
    for await (const entry of (
      folder as FileSystemDirectoryHandle & {
        values(): AsyncIterable<FileSystemFileHandle | FileSystemDirectoryHandle>
      }
    ).values()) {
      signal.throwIfAborted()
      if (entry.kind === 'file') files.push(await entry.getFile())
    }
    return files
  } catch {
    signal.throwIfAborted()
    throw new ServiceError(
      'Could not read the folder. Check access and try again. Previous results are unchanged.',
    )
  }
}

// Stage the whole scan. Prefer exact names among identical copies, even if a renamed
// copy appears first. Only the current candidate's bytes need to be in memory.
export async function reconcile(
  receipts: Receipt[],
  files: readonly File[],
  signal: AbortSignal,
  progress: (done: number, total: number) => void = () => {},
) {
  const sizes = new Set(receipts.map((r) => r.size))
  const results = new Map<Receipt, Verification>()
  const byContent = new Map<string, Receipt[]>()
  const key = (size: number, hash: string) => size + '-' + hash
  for (const receipt of receipts) {
    const id = key(receipt.size, receipt.hash)
    const group = byContent.get(id) ?? []
    group.push(receipt)
    byContent.set(id, group)
  }
  const names = new Set<string>()
  const candidates = [...new Set(files)].filter((file) => {
    names.add(file.name)
    return sizes.has(file.size)
  })
  const copies = new Map<string, number>()
  let done = 0
  progress(0, candidates.length)
  for (const file of candidates) {
    signal.throwIfAborted()
    let hash: string
    try {
      hash = await fingerprint(file)
    } catch {
      signal.throwIfAborted()
      throw new ServiceError(
        'A file was unreadable. Check folder access and try again. Previous results are unchanged.',
      )
    }
    signal.throwIfAborted()
    const id = key(file.size, hash)
    const group = byContent.get(id)
    if (group) {
      const exact = group.find((r) => r.filename === file.name && !results.has(r))
      if (exact) results.set(exact, 'Verified')
      else copies.set(id, (copies.get(id) ?? 0) + 1)
    }
    progress(++done, candidates.length)
  }
  signal.throwIfAborted()
  for (const [id, group] of byContent) {
    let left = copies.get(id) ?? 0
    for (const r of group) {
      if (results.has(r)) continue
      if (left > 0) {
        results.set(r, 'Verified')
        left--
      } else results.set(r, names.has(r.filename) ? 'Mismatch' : 'Missing')
    }
  }
  return results
}
