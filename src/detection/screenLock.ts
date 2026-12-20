interface LockSentinel {
  addEventListener(type: 'release', listener: () => void): void
  release(): Promise<void>
}

export interface ScreenLockHost {
  request: (() => Promise<LockSentinel>) | null
  isVisible(): boolean
  onVisibilityChange(listener: () => void): () => void
}

export type ScreenLockState = 'held' | 'not-held' | 'unsupported'

export interface ScreenLock {
  state(): ScreenLockState
  requests(): number
  stop(): void
}

const RETRY_AFTER_RELEASE_MS = 1_000

/** Keeps the screen awake: asks at start, on every return to visible, and after every release. */
export function keepScreenOn(
  host: ScreenLockHost,
  onState: (state: ScreenLockState) => void,
): ScreenLock {
  let state: ScreenLockState = host.request ? 'not-held' : 'unsupported'
  let requests = 0
  let stopped = false
  let pending = false
  let sentinel: LockSentinel | null = null

  const setState = (next: ScreenLockState) => {
    state = next
    onState(next)
  }

  const acquire = async () => {
    if (!host.request || stopped || pending || state === 'held' || !host.isVisible()) return
    pending = true
    requests += 1
    try {
      const lock = await host.request()
      if (stopped) {
        await lock.release()
        return
      }
      sentinel = lock
      lock.addEventListener('release', () => {
        sentinel = null
        setState('not-held')
        setTimeout(acquire, RETRY_AFTER_RELEASE_MS)
      })
      setState('held')
    } catch {
      setState('not-held')
    } finally {
      pending = false
    }
  }

  const unsubscribe = host.onVisibilityChange(() => void acquire())
  void acquire()

  return {
    state: () => state,
    requests: () => requests,
    stop() {
      stopped = true
      unsubscribe()
      void sentinel?.release()
    },
  }
}

export function browserScreenLockHost(): ScreenLockHost {
  return {
    request: 'wakeLock' in navigator ? () => navigator.wakeLock.request('screen') : null,
    isVisible: () => document.visibilityState === 'visible',
    onVisibilityChange(listener) {
      document.addEventListener('visibilitychange', listener)
      return () => document.removeEventListener('visibilitychange', listener)
    },
  }
}
