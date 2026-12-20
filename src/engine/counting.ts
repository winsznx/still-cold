import {
  COLD_CELSIUS,
  FREEZER_LIMIT,
  FRIDGE_LIMIT,
  isKeepClass,
  NEAR_WINDOW,
  WARM_ALLOWANCE,
} from './limits.ts'
import { darknessBetween, openCutOf } from './timeline.ts'
import type { Fill, FillChange, Item, World } from './types.ts'

export type Status = 'cold' | 'carried' | 'counting' | 'near' | 'use-now' | 'past' | 'settled'

export interface ItemState {
  item: Item
  used: number
  budget: number
  /** Darkness left, or time to the use-by for a Use now item. Never below zero. */
  left: number
  status: Status
}

export function countsFrom(item: Item): number {
  return Math.max(item.addedAt, item.clearedAt ?? item.addedAt)
}

export function fillAt(fills: FillChange[], at: number): Fill {
  const known = fills.filter((change) => change.at <= at).sort((a, b) => a.at - b.at)
  return known.at(-1)?.fill ?? 'half'
}

/** Half-full at any time since the item was last cleared keeps the shorter budget until it clears. */
export function budgetOf(item: Item, fills: FillChange[], now: number): number {
  if (item.appliance === 'fridge') return FRIDGE_LIMIT
  const from = countsFrom(item)
  const everHalf =
    fillAt(fills, from) === 'half' ||
    fills.some((change) => change.fill === 'half' && change.at > from && change.at <= now)
  return FREEZER_LIMIT[everHalf ? 'half' : 'full']
}

/**
 * Darkness counted against an item since it was added or last cleared.
 * A warm reading taken in the dark raises the used time until no more than the chart's allowance is left.
 */
export function usedBy(item: Item, world: World, now: number): number {
  if (isKeepClass(item.cls)) return 0
  const from = countsFrom(item)
  const until = Math.min(now, item.settledAt ?? now)
  const warmReadings = world.readings
    .filter(
      (reading) =>
        reading.appliance === item.appliance &&
        !reading.lightOn &&
        reading.celsius > COLD_CELSIUS &&
        reading.at >= from &&
        reading.at <= until,
    )
    .sort((a, b) => a.at - b.at)

  let used = 0
  let counted = from
  for (const reading of warmReadings) {
    used += darknessBetween(world.cuts, counted, reading.at)
    used = Math.max(used, budgetOf(item, world.fills, reading.at) - WARM_ALLOWANCE[item.cls])
    counted = reading.at
  }
  return used + darknessBetween(world.cuts, counted, until)
}

export function isPast(item: Item, world: World, at: number): boolean {
  if (isKeepClass(item.cls)) return false
  if (item.useBy !== null && at >= item.useBy) return true
  return usedBy(item, world, at) >= budgetOf(item, world.fills, at)
}

export function stateOf(item: Item, world: World, now: number): ItemState {
  const budget = budgetOf(item, world.fills, now)
  const used = usedBy(item, world, now)
  const left = Math.max(0, item.useBy === null ? budget - used : item.useBy - now)
  const status = (): Status => {
    if (item.settledAs !== null) return 'settled'
    if (isPast(item, world, now)) return 'past'
    if (item.useBy !== null) return 'use-now'
    if (openCutOf(world.cuts) === null) return used > 0 ? 'carried' : 'cold'
    return left <= NEAR_WINDOW[item.appliance] ? 'near' : 'counting'
  }
  return { item, used, budget, left, status: status() }
}
