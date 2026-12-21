import type { Orientation } from '../files/download'

type Sample = { bytes: number; ms: number }
const stall = 4000
// Measure active time only. Never count hashing, disk writes or retry waits.
export class Progress {
  private samples: Sample[] = []
  private last = 0
  private bytes = 0
  private length?: number
  private active = false
  private sizes = { landscape: [] as number[], portrait: [] as number[] }
  private completedBytes = 0
  resetSpeed() {
    this.samples = []
    this.active = false
    this.bytes = 0
  }
  begin(now: number) {
    if (now - this.last >= stall) this.samples = []
    this.last = now
    this.active = true
    this.bytes = 0
    this.length = undefined
  }
  update(now: number, bytes: number, length?: number) {
    const ms = now - this.last
    if (ms >= stall) this.samples = []
    else {
      let sample = this.samples.at(-1)
      if (!sample || sample.ms >= 500) {
        sample = { bytes: 0, ms: 0 }
        this.samples.push(sample)
        if (this.samples.length > 10) this.samples.shift()
      }
      sample.ms += ms
      sample.bytes += bytes - this.bytes
    }
    this.last = now
    this.bytes = bytes
    this.length = length
  }
  finish(format: Orientation, size?: number) {
    this.active = false
    if (size) {
      this.completedBytes += size
      this.sizes[format].push(size)
    } else this.samples = []
  }
  read(now: number, remaining: readonly Orientation[]) {
    if (!this.active || !this.bytes) return {}
    const fraction = this.length ? Math.min(1, this.bytes / this.length) : undefined
    if (now - this.last >= stall) return { fraction }
    const samples = this.samples.filter((s) => s.ms >= 500)
    if (!samples.length) return { fraction }
    const speed =
      (samples.reduce((n, s) => n + s.bytes, 0) * 1000) / samples.reduce((n, s) => n + s.ms, 0)
    if (
      samples.length < 3 ||
      !speed ||
      samples.some((s) => Math.abs((s.bytes * 1000) / s.ms - speed) > speed * 0.5)
    )
      return { fraction, speed }
    let total = this.completedBytes
    for (const [index, format] of remaining.entries()) {
      if (index === 0 && this.length) {
        total += this.length
        continue
      }
      const sizes = this.sizes[format]
      if (sizes.length < 3) return { fraction, speed }
      const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length
      if (sizes.some((n) => Math.abs(n - mean) > mean * 0.75) || (!index && this.bytes >= mean))
        return { fraction, speed }
      total += mean
    }
    const seconds = (total - this.completedBytes - this.bytes) / speed
    return seconds > 0 ? { fraction, speed, total, seconds } : { fraction, speed }
  }
}
