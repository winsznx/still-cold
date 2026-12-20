import { describe, expect, it, vi } from 'vitest'
import { at } from '../engine/fixtures.ts'
import { openPowerSignal } from './battery.ts'
import { type Beat, readBeat } from './heartbeat.ts'
import { keepScreenOn, type ScreenLockHost } from './screenLock.ts'

const beat = (time: number, charging: boolean | null): Beat => ({
  at: time,
  charging,
  visible: true,
  screenLockHeld: true,
})

describe('heartbeat', () => {
  it('P2: a missed change is dated to the previous beat', () => {
    const previous = beat(at(13, 5), true)
    const current = beat(at(13, 5) + 15_000, false)
    expect(readBeat(previous, current)).toEqual([
      { kind: 'missed-change', charging: false, at: previous.at },
    ])
  })

  it('P3: more than 3 minutes of silence is found, and 2 min 59 s is not', () => {
    const last = beat(at(13, 5), true)
    expect(readBeat(last, beat(at(16, 40) + 10_000, true))).toEqual([
      { kind: 'silence', from: at(13, 5), to: at(16, 40) + 10_000 },
    ])
    expect(readBeat(last, beat(at(13, 5) + 179_000, true))).toEqual([])
  })

  it('P8: a clock that moved back is reported with its step', () => {
    expect(readBeat(beat(at(14), false), beat(at(13), false))).toEqual([
      { kind: 'clock-back', stepMs: 3_600_000 },
    ])
  })
})

describe('battery signal', () => {
  it('P10: a browser with no battery signal resolves to null', async () => {
    expect(await openPowerSignal({})).toBeNull()
  })

  it('P11: a browser with the signal reports changes', async () => {
    const battery = Object.assign(new EventTarget(), { charging: true, level: 1 })
    const signal = await openPowerSignal({ getBattery: async () => battery })
    const seen: boolean[] = []
    signal?.onChange((charging) => seen.push(charging))
    battery.charging = false
    battery.dispatchEvent(new Event('chargingchange'))
    expect(seen).toEqual([false])
  })
})

describe('screen lock', () => {
  it('P12: the lock is asked for again when the tab returns to view', async () => {
    let visible = true
    let onVisibility = () => {}
    let onRelease = () => {}
    const request = vi.fn(async () => ({
      addEventListener: (_: 'release', listener: () => void) => {
        onRelease = listener
      },
      release: async () => {},
    }))
    const host: ScreenLockHost = {
      request,
      isVisible: () => visible,
      onVisibilityChange: (listener) => {
        onVisibility = listener
        return () => {}
      },
    }
    const lock = keepScreenOn(host, () => {})
    await vi.waitFor(() => expect(lock.state()).toBe('held'))
    visible = false
    onRelease()
    expect(lock.state()).toBe('not-held')
    visible = true
    onVisibility()
    await vi.waitFor(() => expect(lock.state()).toBe('held'))
    expect(request).toHaveBeenCalledTimes(2)
  })
})
