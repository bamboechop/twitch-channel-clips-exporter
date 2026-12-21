import type { Receipt } from './download'
import { ServiceError } from '../twitch/oauth'

type Picker = (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>
export function directoryPicker() {
  const pick = (window as Window & { showDirectoryPicker?: Picker }).showDirectoryPicker
  return typeof pick === 'function' ? pick.bind(window) : undefined
}

export class DestinationError extends ServiceError {}

async function reserve(folder: FileSystemDirectoryHandle, name: string, signal: AbortSignal) {
  try {
    await folder.getFileHandle(name)
    return
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TypeMismatchError') return
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error
  }
  signal.throwIfAborted()
  const handle = await folder.getFileHandle(name, { create: true })
  // getFileHandle doesn't support exclusive creation. Recheck before writing.
  if ((await handle.getFile()).size === 0) return handle
}

async function write(handle: FileSystemFileHandle, blob: Blob, signal: AbortSignal) {
  signal.throwIfAborted()
  const writer = await handle.createWritable()
  try {
    signal.throwIfAborted()
    await writer.write(blob)
    signal.throwIfAborted()
    // Avoid replacing data added externally while the stream was open.
    if ((await handle.getFile()).size !== 0)
      throw new DestinationError(
        'Folder writes stopped because a file changed. Stop other writers before continuing.',
      )
    signal.throwIfAborted()
    await writer.close()
  } catch (error) {
    await writer.abort().catch(() => {})
    throw error
  }
}

// Keep the handoff grace period bounded even on very fast connections.
function handoff(name: string, blob: Blob, pending: Map<Promise<void>, () => void>) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  try {
    document.body.append(a)
    a.click()
  } finally {
    a.remove()
    let resolve!: () => void
    const released = new Promise<void>((done) => {
      resolve = done
    })
    const timer = setTimeout(revoke, 1500)
    function revoke() {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
      pending.delete(released)
      resolve()
    }
    pending.set(released, revoke)
  }
}

export class Destination {
  private used = new Set<string>()
  private pending = new Map<Promise<void>, () => void>()
  constructor(readonly folder?: FileSystemDirectoryHandle) {}
  dispose() {
    for (const release of this.pending.values()) release()
    this.used.clear()
  }
  async check(request = false) {
    const folder = this.folder as
      | (FileSystemDirectoryHandle & {
          queryPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
          requestPermission?(options: { mode: 'readwrite' }): Promise<PermissionState>
          keys?(): AsyncIterableIterator<string>
        })
      | undefined
    if (!folder) return
    try {
      const permission = request
        ? (folder.requestPermission ?? folder.queryPermission)
        : folder.queryPermission
      if (permission && (await permission.call(folder, { mode: 'readwrite' })) !== 'granted')
        throw Error()
      // Check the handle still resolves without creating a test file.
      if (folder.keys)
        for await (const name of folder.keys()) {
          if (name) break
        }
    } catch {
      throw new DestinationError(
        'Can’t access this folder. Restore read and write access to the original folder and check again.',
      )
    }
  }
  async save(blob: Blob, receipt: Receipt, signal: AbortSignal, ready: () => Promise<void>) {
    if (!this.folder && this.pending.size >= 4) await Promise.race(this.pending.keys())
    signal.throwIfAborted()
    await ready()
    const base = receipt.filename
    for (let i = 0; ; i++) {
      signal.throwIfAborted()
      const name = i ? base.slice(0, -4) + ' (' + i + ').mp4' : base
      const key = name.normalize().toLowerCase()
      if (this.used.has(key)) continue
      if (this.folder) {
        try {
          const handle = await reserve(this.folder, name, signal)
          if (!handle) continue
          signal.throwIfAborted()
          await ready()
          await write(handle, blob, signal)
        } catch (error) {
          signal.throwIfAborted()
          if (error instanceof ServiceError) throw error
          if (error instanceof DOMException && error.name === 'QuotaExceededError')
            throw new DestinationError(
              'There isn’t enough free space. Free up space before continuing.',
            )
          throw new DestinationError('Folder writes stopped. Check write access and free space.')
        }
      } else handoff(name, blob, this.pending)
      this.used.add(key)
      return { ...receipt, filename: name }
    }
  }
}
