import { isPast } from './counting.ts'
import type { Settlement, World } from './types.ts'

/** Marks an item cooked, sold or binned. Used after its time is recorded as that, not as saved. */
export function settle(
  world: World,
  itemId: string,
  as: Exclude<Settlement, 'used-late'>,
  now: number,
): World {
  return {
    ...world,
    items: world.items.map((item) => {
      if (item.id !== itemId || item.settledAs !== null) return item
      const late = as !== 'binned' && isPast(item, world, now)
      return { ...item, settledAs: late ? 'used-late' : as, settledAt: now }
    }),
  }
}
