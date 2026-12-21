import { readonly, ref, shallowReadonly, shallowRef } from 'vue'
import type { TwitchSession } from '../twitch/session'
import {
  accountStart,
  clipPage,
  resolveGames,
  scanWindows,
  type ScanIssue,
} from '../twitch/inventory'
import { errorMessage } from '../app/useSession'
import type { Clip, LibraryClip } from './clips'

export function useInventory() {
  const clips = shallowRef<readonly LibraryClip[]>([])
  const found = new Map<string, Clip>()
  const games = new Map<string, string>()
  const loading = ref(false)
  const count = ref(0)
  const issues = shallowRef<readonly ScanIssue[]>([])
  const error = ref('')
  const metadataFailed = ref(false)
  let controller: AbortController | undefined
  let scanEnd: number | undefined

  function reset() {
    controller?.abort()
    controller = undefined
    scanEnd = undefined
    found.clear()
    games.clear()
    clips.value = []
    issues.value = []
    error.value = ''
    metadataFailed.value = loading.value = false
    count.value = 0
  }
  async function load(
    session: TwitchSession,
    onSessionEnd: (session: TwitchSession, error: unknown) => void,
    metadataOnly = false,
  ) {
    if (loading.value) return
    const run = new AbortController()
    controller = run
    const signal = AbortSignal.any([run.signal, session.signal])
    scanEnd ??= Date.now()
    loading.value = true
    error.value = ''
    try {
      if (!metadataOnly) {
        const windows = issues.value.length
          ? [...issues.value]
          : [{ from: await accountStart(session, signal), to: scanEnd }]
        signal.throwIfAborted()
        if (windows.some(({ from, to }) => from > to))
          throw Error('Could not establish the channel date range.')
        const unresolved = await scanWindows(
          windows,
          (window, cursor) => clipPage(session, window, signal, cursor),
          signal,
          (page) => {
            for (const clip of page) found.set(clip.id, clip)
            count.value = found.size
          },
        )
        signal.throwIfAborted()
        issues.value = unresolved
      }
      const unresolvedGames = await resolveGames(
        session,
        Array.from(found.values(), (clip) => clip.game_id),
        games,
        signal,
      )
      signal.throwIfAborted()
      if (run === controller) {
        metadataFailed.value = unresolvedGames
        clips.value = Array.from(found.values(), (clip) => ({
          ...clip,
          game: games.get(clip.game_id) || 'Unknown game',
        }))
      }
    } catch (cause) {
      if (run !== controller) return
      if (session.signal.aborted) onSessionEnd(session, cause)
      else if (!signal.aborted) error.value = errorMessage(cause)
    } finally {
      if (run === controller) {
        loading.value = false
        controller = undefined
      }
    }
  }
  function refresh(session: TwitchSession, onSessionEnd: Parameters<typeof load>[1]) {
    if (loading.value || found.size) return
    scanEnd = undefined
    return load(session, onSessionEnd)
  }
  return {
    clips: shallowReadonly(clips),
    loading: readonly(loading),
    count: readonly(count),
    issues: shallowReadonly(issues),
    error: readonly(error),
    metadataFailed: readonly(metadataFailed),
    load,
    reset,
    refresh,
  }
}
