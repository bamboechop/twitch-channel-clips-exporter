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
  if (!name || !/\.mp4$/i.test(name) || name.length > 180)
    name =
      clip.created_at.slice(0, 19).replace('T', '_') +
      ' - ' +
      clip.title.slice(0, 60) +
      ' - ' +
      clip.id.slice(0, 70) +
      '_' +
      format +
      '.mp4'
  return name
    .replace(/[<>:"/\\|?*\p{Cc}\p{Cf}]/gu, '_')
    .replace(/^\.+/, '_')
    .replace(/^(con|prn|aux|nul|com\d|lpt\d)(?=\s*\.)/i, '_$1')
}
export class RejectedLink extends ServiceError {}
export async function download(
  clip: Clip,
  format: Orientation,
  url: string,
  signal: AbortSignal,
  beforeHandoff: () => Promise<void>,
) {
  const response = await fetch(url, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    cache: 'no-store',
  })
  if ([401, 403, 404, 410].includes(response.status))
    throw new RejectedLink('Media link expired. Review availability again.')
  if (!response.ok)
    throw new ServiceError('Media transfer failed. Check your connection and try again.')
  const blob = await response.blob()
  const expected = Number(response.headers.get('content-length'))
  if (
    !blob.size ||
    (expected && expected !== blob.size) ||
    (await blob.slice(4, 8).text()) !== 'ftyp'
  )
    throw new ServiceError('Incomplete or unexpected MP4. Retry the download.')
  const receipt = {
    filename: filename(clip, format, response.headers.get('content-disposition')),
    size: blob.size,
    hash: await fingerprint(blob),
  }
  await beforeHandoff()
  signal.throwIfAborted()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = receipt.filename
  try {
    document.body.append(a)
    a.click()
  } finally {
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  return receipt
}
