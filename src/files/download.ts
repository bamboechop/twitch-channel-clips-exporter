import { Destination } from './destination'
import type { Clip } from '../library/clips'
import { ServiceError } from '../twitch/oauth'
export type Orientation = 'landscape' | 'portrait'
export interface Receipt {
  filename: string
  size: number
  hash: string
}
export async function fingerprint(file: Blob) {
  const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}
export async function verify(file: File, receipt: Receipt) {
  if (file.size !== receipt.size) return false
  try {
    return (await fingerprint(file)) === receipt.hash
  } catch {
    throw new ServiceError(
      'Could not read the file for verification. Choose the saved MP4 and try again.',
    )
  }
}
export function filename(clip: Clip, format: Orientation, header: string | null) {
  let name = header?.match(/filename="?([^";]+)/i)?.[1]
  const encoded = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  if (encoded)
    try {
      name = decodeURIComponent(encoded)
    } catch {
      /* Fall back to the plain name. */
    }
  if (
    !name ||
    !/\.mp4$/i.test(name) ||
    name.length > 180 ||
    new TextEncoder().encode(name).length > 220
  )
    name =
      clip.created_at.slice(0, 19).replace('T', '_') +
      ' - ' +
      truncate(clip.title || 'Untitled', 90) +
      ' - ' +
      truncate(clip.id, 85) +
      '_' +
      format +
      '.mp4'
  return name
    .replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '_')
    .replace(/^\.+/, '_')
    .replace(/^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(?=\s*\.)/i, '_$1')
}
export class RejectedLink extends ServiceError {}
function truncate(text: string, limit: number) {
  const encoder = new TextEncoder()
  let result = ''
  for (const char of text) {
    limit -= encoder.encode(char).length
    if (limit < 0) break
    result += char
  }
  return result
}
export class TransientTransfer extends ServiceError {}
export class MediaNetworkError extends TransientTransfer {}
export async function download(
  clip: Clip,
  format: Orientation,
  url: string,
  signal: AbortSignal,
  beforeHandoff: () => Promise<void>,
  destination = new Destination(),
  progress: (bytes: number, total?: number) => void = () => {},
) {
  const { blob, header } = await receive(url, signal, progress).catch((error) => {
    signal.throwIfAborted()
    if (error instanceof TypeError) throw new MediaNetworkError('Could not receive the video.')
    throw error
  })
  signal.throwIfAborted()
  const receipt = {
    filename: filename(clip, format, header),
    size: blob.size,
    hash: await fingerprint(blob),
  }
  signal.throwIfAborted()
  return destination.save(blob, receipt, signal, beforeHandoff)
}

async function receive(
  url: string,
  signal: AbortSignal,
  progress: (bytes: number, total?: number) => void,
) {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    cache: 'no-store',
  })
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {})
    if ([401, 403, 404, 410].includes(response.status))
      throw new RejectedLink('Media link expired.')
    if (response.status >= 500 || [408, 429].includes(response.status))
      throw new TransientTransfer('Media transfer interrupted.')
    throw new ServiceError('Media transfer failed.')
  }
  const length = Number(response.headers.get('content-length'))
  const total =
    Number.isSafeInteger(length) && length > 0 && !response.headers.has('content-encoding')
      ? length
      : undefined
  const reader = response.body.getReader()
  const parts: Uint8Array<ArrayBuffer>[] = []
  let bytes = 0
  for (;;) {
    signal.throwIfAborted()
    const { value, done } = await reader.read()
    signal.throwIfAborted()
    if (done) break
    parts.push(value as Uint8Array<ArrayBuffer>)
    bytes += value.byteLength
    progress(bytes, total)
  }
  if (!bytes || (total && total !== bytes)) throw new TransientTransfer('Incomplete MP4.')
  const blob = new Blob(parts, { type: 'video/mp4' })
  parts.length = 0
  if ((await blob.slice(4, 8).text()) !== 'ftyp') throw new ServiceError('Unexpected media format.')
  return { blob, header: response.headers.get('content-disposition') }
}

export async function verifySavedFile(
  folder: FileSystemDirectoryHandle,
  receipt: Receipt,
  signal: AbortSignal,
) {
  const handle = await folder.getFileHandle(receipt.filename)
  signal.throwIfAborted()
  const file = await handle.getFile()
  signal.throwIfAborted()
  return verify(file, receipt)
}
