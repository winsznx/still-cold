import type { Check, LogEntry, World } from '../engine/index.ts'
import { DEFAULT_ROOM_CELSIUS } from '../thaw/estimate.ts'

export interface Settings {
  id: 'settings'
  roomCelsius: number
  setupDone: boolean
  /** The cut whose power-back check is still to do. */
  pendingCheck: string | null
  /** Message offers already made, so each is made once. */
  offered: string[]
}

export interface Saved {
  settings: Settings
  world: World
  checks: Check[]
  log: LogEntry[]
}

export function emptySaved(): Saved {
  return {
    settings: {
      id: 'settings',
      roomCelsius: DEFAULT_ROOM_CELSIUS,
      setupDone: false,
      pendingCheck: null,
      offered: [],
    },
    world: { items: [], cuts: [], readings: [], fills: [] },
    checks: [],
    log: [],
  }
}
