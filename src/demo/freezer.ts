import type { Item } from '../engine/types.ts'

type DemoItem = Pick<Item, 'appliance' | 'name' | 'cls' | 'action' | 'kg' | 'naira'>

/** One example figure for every item. It is not a market price, and the screen says so. */
export const EXAMPLE_NAIRA_PER_KG = 1_000

const demo = (
  appliance: Item['appliance'],
  name: string,
  cls: Item['cls'],
  action: Item['action'],
  kg: number,
): DemoItem => ({ appliance, name, cls, action, kg, naira: kg * EXAMPLE_NAIRA_PER_KG })

export const DEMO_FILL = 'half'

export const DEMO_ITEMS: DemoItem[] = [
  demo('fridge', 'Raw fish', 'F-USE', 'cook', 2),
  demo('fridge', 'Cooked stew', 'F-USE', 'eat', 1.5),
  demo('fridge', 'Milk', 'F-USE', 'use', 1),
  demo('fridge', 'Butter', 'F-KEEP', 'use', 0.25),
  demo('freezer', 'Chicken', 'Z-A', 'cook', 3),
  demo('freezer', 'Fish', 'Z-A', 'cook', 2.5),
  demo('freezer', 'Ice cream', 'Z-ICE', 'eat', 1),
  demo('freezer', 'Frozen vegetables', 'Z-VEG', 'cook', 1),
  demo('freezer', 'Bread', 'Z-KEEP', 'eat', 0.5),
]
