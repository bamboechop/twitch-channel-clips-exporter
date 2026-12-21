import { it, expect, vi, afterEach } from 'vitest'
import { effectScope } from 'vue'
import { useActivity } from './activity'
afterEach(() => vi.useRealTimers())
it('replaces notifications, keeps eight newest first and clears session timers', () => {
  vi.useFakeTimers()
  const scope = effectScope()
  const activity = scope.run(useActivity)!
  for (let i = 0; i < 8; i++) activity.notify('blocked')
  vi.advanceTimersByTime(5000)
  activity.notify('restored')
  expect(activity.messages.value).toHaveLength(8)
  expect(activity.messages.value[0][0]).toBe('success')
  expect(activity.messages.value[1][0]).toBe('error')
  vi.advanceTimersByTime(5499)
  expect(activity.visible.value).toBe(true)
  vi.advanceTimersByTime(1)
  expect(activity.visible.value).toBe(false)
  activity.notify('offline')
  activity.pause()
  activity.notify('offline')
  vi.advanceTimersByTime(6000)
  expect(activity.visible.value).toBe(true)
  activity.resume()
  activity.open.value = true
  activity.clear()
  expect(activity.messages.value).toEqual([])
  expect(activity.open.value).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  activity.notify('sent')
  scope.stop()
  expect(vi.getTimerCount()).toBe(0)
  expect(activity.messages.value).toEqual([])
})
