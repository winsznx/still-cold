import {
  type Action,
  type Amount,
  type Appliance,
  amountOf,
  type Cut,
  FIRST_GROUP_WINDOW,
  type Item,
  type ItemClass,
  type ItemState,
  isKeepClass,
  type LogEntry,
  openCutOf,
  type Status,
  stateOf,
  type World,
} from '../engine/index.ts'

export interface DecisionRow {
  itemId: string
  name: string
  appliance: Appliance
  cls: ItemClass
  action: Action
  kg: number
  naira: number | null
  status: Status
  left: number
  /** Set while the light is off, and for a Use now item at any time. */
  deadline: number | null
}

export interface ApplianceClock {
  appliance: Appliance
  left: number
  budget: number
}

export interface SettledRow {
  name: string
  appliance: Appliance
  action: Action
}

export interface LightBack {
  lasted: number
  kept: SettledRow[]
  used: SettledRow[]
  binned: SettledRow[]
  undecided: SettledRow[]
}

/** The one record the list, the headline and the message are all made from. */
export interface DecisionRecord {
  madeAt: number
  openCut: Cut | null
  clocks: Record<Appliance, ApplianceClock | null>
  /** Ordered, still inside their time. */
  rows: DecisionRow[]
  firstGroup: DecisionRow[]
  /** Past their time and not yet settled. */
  past: DecisionRow[]
  keepers: DecisionRow[]
  saveable: Amount
  firstGroupTotal: Amount
  lightBack: LightBack | null
}

const CLASS_ORDER: ItemClass[] = ['F-USE', 'Z-ICE', 'Z-A', 'Z-VEG', 'F-KEEP', 'Z-KEEP']

function toRow({ item, left, status }: ItemState, lightOff: boolean, now: number): DecisionRow {
  const deadline = item.useBy ?? (lightOff ? now + left : null)
  const { appliance, cls, action, kg, naira, name } = item
  return { itemId: item.id, name, appliance, cls, action, kg, naira, status, left, deadline }
}

function byOrder(a: DecisionRow, b: DecisionRow): number {
  const useNowFirst = Number(b.status === 'use-now') - Number(a.status === 'use-now')
  return (
    useNowFirst ||
    a.left - b.left ||
    CLASS_ORDER.indexOf(a.cls) - CLASS_ORDER.indexOf(b.cls) ||
    b.kg - a.kg
  )
}

function firstGroupOf(rows: DecisionRow[]): DecisionRow[] {
  const useNow = rows.filter((row) => row.status === 'use-now')
  if (useNow.length > 0) return useNow
  const shortest = rows[0]?.left ?? 0
  return rows.filter((row) => row.left - shortest <= FIRST_GROUP_WINDOW)
}

function clockFor(appliance: Appliance, states: ItemState[]): ApplianceClock | null {
  const running = states
    .filter((s) => s.item.appliance === appliance && s.item.useBy === null && s.status !== 'past')
    .sort((a, b) => a.left - b.left)
  const tightest = running[0]
  return tightest ? { appliance, left: tightest.left, budget: tightest.budget } : null
}

function lightBackFrom(entry: LogEntry, items: Item[]): LightBack {
  const named = (outcome: LogEntry['items'][number]['outcome']): SettledRow[] =>
    entry.items
      .filter((logged) => logged.outcome === outcome)
      .flatMap((logged) => {
        const item = items.find((candidate) => candidate.id === logged.itemId)
        if (!item) return []
        const action = item.settledAs === 'sold' ? 'sell' : item.action
        return [{ name: item.name, appliance: item.appliance, action }]
      })
  return {
    lasted: entry.end - entry.start,
    kept: named('kept'),
    used: named('used'),
    binned: named('binned'),
    undecided: named('undecided'),
  }
}

export function decide(
  world: World,
  now: number,
  lastEntry: LogEntry | null = null,
): DecisionRecord {
  const openCut = openCutOf(world.cuts)
  const present = world.items.filter((item) => item.settledAs === null)
  const states = present.filter((i) => !isKeepClass(i.cls)).map((i) => stateOf(i, world, now))
  const row = (state: ItemState) => toRow(state, openCut !== null, now)
  const rows = states
    .filter((state) => state.status !== 'past')
    .map(row)
    .sort(byOrder)
  const firstGroup = firstGroupOf(rows)
  return {
    madeAt: now,
    openCut,
    clocks: { fridge: clockFor('fridge', states), freezer: clockFor('freezer', states) },
    rows,
    firstGroup,
    past: states.filter((state) => state.status === 'past').map(row),
    keepers: present.filter((i) => isKeepClass(i.cls)).map((i) => row(stateOf(i, world, now))),
    saveable: amountOf(rows),
    firstGroupTotal: amountOf(firstGroup),
    lightBack: !openCut && lastEntry?.closedAt ? lightBackFrom(lastEntry, world.items) : null,
  }
}
