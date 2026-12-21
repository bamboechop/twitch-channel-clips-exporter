import type { Clip, Links } from './twitch'
export type Format = 'landscape' | 'portrait'
export type Status =
  | 'Ready'
  | 'Unavailable'
  | 'Failed'
  | 'Receiving'
  | 'Requested'
  | 'Saved'
  | 'Verified'
  | 'Canceled'
  | 'Missing'
export type Job = {
  clip: Clip
  format: Format
  status: Status
  url?: string
  detail?: string
  filename?: string
  bytes?: number
  expected?: number
  hash?: string
  media?: string
}
export function lookup(job: Job, links: Links[]) {
  const entry = links.find((l) => l.clip_id === job.clip.id)
  const url =
    entry?.[(job.format + '_download_url') as 'landscape_download_url' | 'portrait_download_url']
  job.url = undefined
  if (!entry) {
    job.status = 'Failed'
    job.detail = 'Twitch omitted this clip. Check access or retry.'
  } else if (!url) {
    job.status = 'Unavailable'
    job.detail = 'No ' + job.format + ' version'
  } else if (!url.startsWith('https://')) {
    job.status = 'Failed'
    job.detail = 'Unexpected media link'
  } else {
    job.status = 'Ready'
    job.url = url
    job.detail = ''
  }
}
export async function fingerprint(file: Blob) {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('')
}
export function filename(job: Job, disposition: string | null) {
  const c = job.clip
  const raw = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  let name = disposition?.match(/filename="?([^";]+)/i)?.[1]
  if (raw)
    try {
      name = decodeURIComponent(raw)
    } catch {
      /* use fallback */
    }
  const timestamp = c.created_at.slice(0, 19).replace('T', '_').replaceAll(':', '-')
  const fallback =
    timestamp + ' - ' + c.title.slice(0, 70) + ' - ' + c.id + '_' + job.format + '.mp4'
  const value = name?.toLowerCase().endsWith('.mp4') && name.length < 190 ? name : fallback
  return value
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/^\.+/, '_')
    .replace(/^(con|prn|aux|nul|com\d|lpt\d)\./i, '_$1.')
}
export class FetchFailure extends Error {}
export class Blocked extends Error {}

async function describe(blob: Blob) {
  const video = document.createElement('video')
  const url = URL.createObjectURL(blob)
  try {
    return await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve('Metadata timeout'), 6000)
      video.onloadedmetadata = () => {
        clearTimeout(timer)
        resolve(
          video.videoWidth + ' × ' + video.videoHeight + ' · ' + video.duration.toFixed(1) + ' s',
        )
      }
      video.onerror = () => {
        clearTimeout(timer)
        resolve('Preview codec unknown')
      }
      video.preload = 'metadata'
      video.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function receive(
  job: Job,
  folder: FileSystemDirectoryHandle | undefined,
  used: Set<string>,
  signal: AbortSignal,
) {
  job.status = 'Receiving'
  job.bytes = 0
  job.detail = ''
  job.hash = undefined
  job.media = undefined
  const res = await fetch(job.url!, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal,
    cache: 'no-store',
  }).catch(() => {
    signal.throwIfAborted()
    throw new Blocked('Browser could not read media. Check network and CDN CORS.')
  })
  if (!res.ok) throw new FetchFailure('Media HTTP ' + res.status)
  const type = res.headers.get('Content-Type')?.split(';')[0] || ''
  if (!res.body || /text\/|json|xml/i.test(type))
    throw Error('Unexpected response instead of video')
  job.expected = Number(res.headers.get('content-length')) || undefined
  const reader = res.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    chunks.push(value as Uint8Array<ArrayBuffer>)
    job.bytes += value.byteLength
  }
  if (!job.bytes || (job.expected && job.expected !== job.bytes))
    throw new FetchFailure('Incomplete transfer')
  const blob = new Blob(chunks, { type: type || 'video/mp4' })
  chunks.length = 0
  const signature = await blob.slice(4, 8).text()
  if (signature !== 'ftyp' && !type.startsWith('video/'))
    throw Error('Unknown file type, save stopped')
  job.hash = await fingerprint(blob)
  const disposition = res.headers.get('content-disposition')
  job.media = [
    await describe(blob),
    type || 'MIME hidden',
    disposition ? 'Disposition visible' : 'No visible disposition',
    job.expected ? 'Length visible' : 'No visible length',
  ].join(' · ')
  signal.throwIfAborted()
  const base = filename(job, disposition)
  let name = base
  for (let i = 1; ; i++) {
    if (!used.has(name.toLowerCase())) {
      if (!folder) break
      try {
        await folder.getFileHandle(name)
      } catch (e) {
        if (e instanceof DOMException && e.name === 'NotFoundError') break
        throw e
      }
    }
    name = base.slice(0, -4) + ' (' + i + ').mp4'
  }
  signal.throwIfAborted()
  job.filename = name
  if (folder) {
    const handle = await folder.getFileHandle(name, { create: true })
    const writer = await handle.createWritable()
    try {
      await writer.write(blob)
      signal.throwIfAborted()
      await writer.close()
    } catch (e) {
      await writer.abort().catch(() => {})
      throw e
    }
    job.status = 'Saved'
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    job.status = 'Requested'
  }
  used.add(name.toLowerCase())
  job.url = undefined
}

export async function reconcile(jobs: Job[], files: File[]) {
  const pending = jobs.filter(
    (j) => ['Requested', 'Saved', 'Verified', 'Missing'].includes(j.status) && j.hash,
  )
  const found = new Set<Job>()
  for (const file of files) {
    const possible = pending.filter((j) => j.bytes === file.size && !found.has(j))
    if (!possible.length) continue
    const hash = await fingerprint(file)
    const matching = possible.filter((j) => j.hash === hash)
    const match = matching.find((j) => j.filename === file.name) ?? matching[0]
    if (match) found.add(match)
  }
  for (const job of pending) job.status = found.has(job) ? 'Verified' : 'Missing'
}
