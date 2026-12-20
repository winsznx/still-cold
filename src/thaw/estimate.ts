import { fillAt } from '../engine/counting.ts'
import { HOUR } from '../engine/limits.ts'
import { openCutOf } from '../engine/timeline.ts'
import type { Fill, Reading, World } from '../engine/types.ts'

export const DEFAULT_ROOM_CELSIUS = 32
export const FREEZER_START_CELSIUS = -18
/** Thawing food starts to hold the temperature near here, so the model stops. */
export const SOFT_POINT_CELSIUS = -5
const STEADY_SUPPLY_MS = 24 * HOUR

/** Share of the gap to room temperature closed each hour. Each edge comes from one published test. */
export const THAW_RATES: Record<Fill, { slow: number; fast: number }> = {
  half: { slow: 0.026, fast: 0.0771 },
  full: { slow: 0.013, fast: 0.0316 },
}

export function temperatureAfter(room: number, start: number, rate: number, hours: number): number {
  return room - (room - start) * (1 - rate) ** hours
}

export function hoursToReach(room: number, start: number, rate: number, target: number): number {
  if (start >= target) return 0
  if (room <= target) return Number.POSITIVE_INFINITY
  return Math.log((room - target) / (room - start)) / Math.log(1 - rate)
}

export interface Start {
  celsius: number
  at: number
  measured: Reading | null
}

export type FreezerEstimate =
  | { kind: 'none' }
  | { kind: 'needs-reading' }
  | { kind: 'soft'; since: number; measured: Reading | null }
  | { kind: 'band'; low: number; high: number; softAt: number; measured: Reading | null }

function findStart(world: World, cutStart: number): Start | null {
  const previousEnd = world.cuts
    .filter((cut) => cut.end !== null && cut.end <= cutStart)
    .reduce((latest, cut) => Math.max(latest, cut.end ?? 0), Number.NEGATIVE_INFINITY)
  const reading = world.readings
    .filter((r) => r.appliance === 'freezer' && r.at >= previousEnd)
    .sort((a, b) => a.at - b.at)
    .at(-1)
  if (reading) {
    return { celsius: reading.celsius, at: Math.max(reading.at, cutStart), measured: reading }
  }
  if (cutStart - previousEnd < STEADY_SUPPLY_MS) return null
  return { celsius: FREEZER_START_CELSIUS, at: cutStart, measured: null }
}

/** Informs the screen only. No limit, deadline, status or outcome reads this. */
export function estimateFreezer(world: World, room: number, now: number): FreezerEstimate {
  const cut = openCutOf(world.cuts)
  if (!cut) return { kind: 'none' }
  const start = findStart(world, cut.start)
  if (!start) return { kind: 'needs-reading' }
  const rates = THAW_RATES[fillAt(world.fills, now)]
  const softAt = start.at + hoursToReach(room, start.celsius, rates.fast, SOFT_POINT_CELSIUS) * HOUR
  if (now >= softAt) return { kind: 'soft', since: softAt, measured: start.measured }
  const hours = Math.max(0, now - start.at) / HOUR
  return {
    kind: 'band',
    low: temperatureAfter(room, start.celsius, rates.slow, hours),
    high: temperatureAfter(room, start.celsius, rates.fast, hours),
    softAt,
    measured: start.measured,
  }
}
