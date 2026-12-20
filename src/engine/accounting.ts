import { isPast } from './counting.ts'
import { isKeepClass, LOGGED_CUT_MINIMUM } from './limits.ts'
import type { Cut, CutSource, Item, World } from './types.ts'

export interface Amount {
  kg: number
  naira: number
  /** Items in this amount that have no naira value. */
  unpriced: number
}

export type LoggedOutcome = 'used' | 'kept' | 'binned' | 'used-late' | 'undecided'

export interface LogEntry {
  id: string
  start: number
  end: number
  sources: CutSource[]
  endUncertain: boolean
  closedAt: number | null
  atStake: Amount
  outcomes: Record<LoggedOutcome, Amount>
  items: {
    itemId: string
    name: string
    kg: number
    naira: number | null
    outcome: LoggedOutcome
  }[]
}

const OUTCOMES: LoggedOutcome[] = ['used', 'kept', 'binned', 'used-late', 'undecided']

export function amountOf(items: Pick<Item, 'kg' | 'naira'>[]): Amount {
  return items.reduce<Amount>(
    (sum, item) => ({
      kg: sum.kg + item.kg,
      naira: sum.naira + (item.naira ?? 0),
      unpriced: sum.unpriced + (item.naira === null ? 1 : 0),
    }),
    { kg: 0, naira: 0, unpriced: 0 },
  )
}

export function addAmounts(amounts: Amount[]): Amount {
  return amounts.reduce(
    (sum, amount) => ({
      kg: sum.kg + amount.kg,
      naira: sum.naira + amount.naira,
      unpriced: sum.unpriced + amount.unpriced,
    }),
    { kg: 0, naira: 0, unpriced: 0 },
  )
}

export function savedOf(entry: LogEntry): Amount {
  return addAmounts([entry.outcomes.used, entry.outcomes.kept])
}

export function earnsEntry(cut: Cut, isDemo: boolean): boolean {
  if (!cut.confirmed || cut.end === null) return false
  return isDemo || cut.end - cut.start >= LOGGED_CUT_MINIMUM
}

function countedDuring(item: Item, cut: Cut): boolean {
  if (isKeepClass(item.cls)) return false
  const leftAt = item.settledAt ?? Number.POSITIVE_INFINITY
  return item.addedAt < (cut.end ?? Number.POSITIVE_INFINITY) && leftAt > cut.start
}

function outcomeAt(item: Item, world: World, at: number): LoggedOutcome {
  if (item.settledAs !== null && item.settledAt !== null && item.settledAt <= at) {
    return item.settledAs === 'sold' ? 'used' : item.settledAs
  }
  return isPast({ ...item, settledAs: null, settledAt: null }, world, at) ? 'undecided' : 'kept'
}

/** The log entry for one cut as it stands at `at`. Pass `closed` when its outcomes are final. */
export function logEntryFor(cut: Cut, world: World, at: number, closed: boolean): LogEntry {
  const items = world.items
    .filter((item) => countedDuring(item, cut))
    .map((item) => ({
      itemId: item.id,
      name: item.name,
      kg: item.kg,
      naira: item.naira,
      outcome: outcomeAt(item, world, at),
    }))
  const outcomes = Object.fromEntries(
    OUTCOMES.map((outcome) => [outcome, amountOf(items.filter((i) => i.outcome === outcome))]),
  ) as Record<LoggedOutcome, Amount>
  return {
    id: cut.id,
    start: cut.start,
    end: cut.end ?? at,
    sources: cut.sources,
    endUncertain: cut.endUncertain,
    closedAt: closed ? at : null,
    atStake: amountOf(items),
    outcomes,
    items,
  }
}
