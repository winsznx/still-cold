import { HOUR, MINUTE } from './limits.ts'
import { recordCut } from './timeline.ts'
import type { Fill, Item, Reading, World } from './types.ts'

/** Midnight on an arbitrary day. Tests speak in clock times through `at`. */
export const DAY = new Date(2026, 11, 14).getTime()

export function at(hours: number, minutes = 0): number {
  return DAY + hours * HOUR + minutes * MINUTE
}

let nextId = 0
const id = () => `t${++nextId}`

export function item(fields: Partial<Item> = {}): Item {
  const cls = fields.cls ?? 'F-USE'
  return {
    id: id(),
    appliance: cls.startsWith('F') ? 'fridge' : 'freezer',
    name: 'Fish',
    cls,
    action: 'cook',
    kg: 1,
    naira: null,
    addedAt: DAY,
    clearedAt: null,
    useBy: null,
    settledAs: null,
    settledAt: null,
    ...fields,
  }
}

export function reading(fields: Partial<Reading> & Pick<Reading, 'at' | 'celsius'>): Reading {
  return { id: id(), appliance: 'fridge', place: 'food', lightOn: true, ...fields }
}

export function world(items: Item[], options: { fill?: Fill; readings?: Reading[] } = {}): World {
  return {
    items,
    cuts: [],
    readings: options.readings ?? [],
    fills: [{ id: id(), at: DAY, fill: options.fill ?? 'half' }],
  }
}

export function withCut(base: World, start: number, end: number | null = null): World {
  return { ...base, cuts: recordCut(base.cuts, { id: id(), start, end, source: 'battery' }) }
}

export function withReading(base: World, added: Reading): World {
  return { ...base, readings: [...base.readings, added] }
}

export function only(base: World): Item {
  const [first] = base.items
  if (!first) throw new Error('World has no items')
  return first
}
