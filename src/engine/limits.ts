import type { Appliance, Fill, ItemClass } from './types.ts'

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE

/** Published limits. Sources: FoodSafety.gov and CDC. Nothing in the product extends them. */
export const FRIDGE_LIMIT = 4 * HOUR
export const FREEZER_LIMIT: Record<Fill, number> = { full: 48 * HOUR, half: 24 * HOUR }
/** The chart says 40 °F, which is 4.4 °C. This is stricter, so it can only shorten time. */
export const COLD_CELSIUS = 4.0
export const FROZEN_CELSIUS = 0

/** How long each class may be held above the cold limit. */
export const WARM_ALLOWANCE: Record<ItemClass, number> = {
  'F-USE': 2 * HOUR,
  'Z-A': 2 * HOUR,
  'Z-VEG': 6 * HOUR,
  'Z-ICE': 0,
  'F-KEEP': Number.POSITIVE_INFINITY,
  'Z-KEEP': Number.POSITIVE_INFINITY,
}

export const NEAR_WINDOW: Record<Appliance, number> = { fridge: 60 * MINUTE, freezer: 2 * HOUR }
export const FIRST_GROUP_WINDOW = 60 * MINUTE
export const LOGGED_CUT_MINIMUM = 60_000

const KEEP_CLASSES: ReadonlySet<ItemClass> = new Set(['F-KEEP', 'Z-KEEP'])

export function isKeepClass(cls: ItemClass): boolean {
  return KEEP_CLASSES.has(cls)
}
