import { openPowerSignal, type PowerSignal } from '../detection/battery.ts'
import { BEAT_EVERY_MS, type Beat, readBeat } from '../detection/heartbeat.ts'
import {
  browserScreenLockHost,
  keepScreenOn,
  type ScreenLockState,
} from '../detection/screenLock.ts'
import type { Session } from './session.ts'

export interface SensorState {
  /** Null until the browser has answered. */
  hasSignal: boolean | null
  charging: boolean | null
  screenLock: ScreenLockState
}

export const SENSOR_OFF: SensorState = {
  hasSignal: null,
  charging: null,
  screenLock: 'not-held',
}

/** Watches the power and turns what it sees into session events. Demo has no heartbeat to keep. */
export async function startSensor(
  session: Session,
  onState: (change: Partial<SensorState>) => void,
): Promise<() => void> {
  const lock = keepScreenOn(browserScreenLockHost(), (screenLock) => onState({ screenLock }))
  const power = await openPowerSignal()
  onState({ hasSignal: power !== null, charging: power?.charging() ?? null })

  let heartbeat: Heartbeat | null = null
  const stopPower = power?.onChange((charging) => {
    onState({ charging })
    if (charging) session.lightBack()
    else session.lightGone('battery')
    void heartbeat?.beat()
  })
  if (!session.isDemo) heartbeat = await startHeartbeat(session, power, () => lock.state())

  return () => {
    lock.stop()
    stopPower?.()
    heartbeat?.stop()
  }
}

interface Heartbeat {
  beat(): Promise<void>
  stop(): void
}

async function startHeartbeat(
  session: Session,
  power: PowerSignal | null,
  lockState: () => ScreenLockState,
): Promise<Heartbeat> {
  let previous = await session.lastBeat()

  const beat = async () => {
    const current: Beat = {
      at: Date.now(),
      charging: power?.charging() ?? null,
      visible: document.visibilityState === 'visible',
      screenLockHeld: lockState() === 'held',
    }
    const findings = readBeat(previous, current)
    previous = current
    for (const finding of findings) {
      if (finding.kind === 'clock-back') session.clockSteppedBack(finding.stepMs)
      else if (finding.kind === 'silence') session.silenceFound(finding, current.charging)
      else if (finding.charging) session.lightBack(finding.at)
      else session.lightGone('poll', finding.at)
    }
    await session.saveBeat(current)
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible') void beat()
  }
  await beat()
  const timer = setInterval(() => void beat(), BEAT_EVERY_MS)
  document.addEventListener('visibilitychange', onVisible)
  return {
    beat,
    stop() {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    },
  }
}
