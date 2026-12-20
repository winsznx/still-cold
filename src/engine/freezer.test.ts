import { describe, expect, it } from 'vitest'
import { at, item, only, reading, withCut, withReading, world } from './fixtures.ts'
import {
  applyFreezerOutcomes,
  type FeelAnswer,
  type Fill,
  freezerOutcomes,
  HOUR,
  type ItemClass,
  logEntryFor,
  MINUTE,
  type Reading,
  settle,
  stateOf,
  usedBy,
  type World,
} from './index.ts'

const CLASSES: ItemClass[] = ['Z-A', 'Z-ICE', 'Z-VEG', 'Z-KEEP']
const mixed = (fill: Fill = 'full') =>
  world(
    CLASSES.map((cls) => item({ id: cls, cls })),
    { fill },
  )
const one = (fill: Fill) => world([item({ cls: 'Z-A' })], { fill })

function check(w: World, answer: FeelAnswer, now: number, taken: Reading | null = null) {
  const seen = taken ? withReading(w, taken) : w
  const outcomes = freezerOutcomes(seen, answer, taken, now)
  return {
    after: applyFreezerOutcomes(seen, outcomes, now),
    outcomes: Object.fromEntries(outcomes.map((o) => [o.itemId, o])),
  }
}
const statusIn = (w: World, id: string, now: number) => {
  const found = w.items.find((i) => i.id === id)
  if (!found) throw new Error(`No item ${id}`)
  return stateOf(found, w, now)
}
const freezerAt = (time: number, celsius: number, lightOn = true) =>
  reading({ at: time, celsius, lightOn, appliance: 'freezer' })

describe('freezer', () => {
  it('Z1: a full freezer has 1 min left at 47 h 59 min, then is past', () => {
    const w = withCut(one('full'), at(0))
    expect(stateOf(only(w), w, at(47, 59)).left).toBe(MINUTE)
    expect(stateOf(only(w), w, at(48)).status).toBe('past')
  })

  it('Z2: a half-full freezer is past at 24 h', () => {
    const w = withCut(one('half'), at(0))
    expect(stateOf(only(w), w, at(24)).status).toBe('past')
  })

  it('Z3: cuts of 20, 20 and 8 h add up to past', () => {
    const w = withCut(withCut(withCut(one('full'), at(0), at(20)), at(24), at(44)), at(50), at(58))
    expect(stateOf(only(w), w, at(57, 59)).status).not.toBe('past')
    expect(stateOf(only(w), w, at(58)).status).toBe('past')
  })

  it('Z4: Still hard clears everything, ice cream included', () => {
    const { after } = check(withCut(mixed(), at(0), at(30)), 'hard', at(31))
    for (const i of after.items) expect(usedBy(i, after, at(32))).toBe(0)
    expect(after.items.every((i) => i.settledAs === null)).toBe(true)
  })

  it('Z5: Soft clears meat and vegetables and bins ice cream', () => {
    const { after, outcomes } = check(withCut(mixed(), at(0), at(30)), 'soft', at(31))
    expect(statusIn(after, 'Z-A', at(31)).status).toBe('cold')
    expect(statusIn(after, 'Z-VEG', at(31)).status).toBe('cold')
    expect(outcomes['Z-ICE']?.outcome).toBe('bin')
    expect(after.items.find((i) => i.id === 'Z-ICE')?.settledAs).toBe('binned')
  })

  it('Z6: Still hard with a 2 °C reading is treated as Soft', () => {
    const now = at(31)
    const { outcomes } = check(withCut(mixed(), at(0), at(30)), 'hard', now, freezerAt(now, 2))
    expect(outcomes['Z-A']?.outcome).toBe('refreeze-or-cook')
    expect(outcomes['Z-ICE']?.outcome).toBe('bin')
  })

  it('Z7: Thawed with a cold reading 90 min old gives use-by times', () => {
    const w = withReading(withCut(mixed(), at(8), at(17, 50)), freezerAt(at(16, 30), 3, false))
    const { after, outcomes } = check(w, 'thawed', at(18))
    expect(outcomes['Z-A']).toMatchObject({ outcome: 'use-now', useBy: at(18, 30) })
    expect(outcomes['Z-VEG']).toMatchObject({ outcome: 'use-now', useBy: at(22, 30) })
    expect(outcomes['Z-ICE']?.outcome).toBe('bin')
    expect(outcomes['Z-KEEP']?.outcome).toBe('refreeze')
    expect(after.items.every((i) => i.clearedAt === null)).toBe(true)
  })

  it('Z8: Thawed with no reading on record is past its time', () => {
    const { after, outcomes } = check(withCut(mixed(), at(8), at(18)), 'thawed', at(18))
    expect(statusIn(after, 'Z-A', at(18)).status).toBe('past')
    expect(statusIn(after, 'Z-VEG', at(18)).status).toBe('past')
    expect(outcomes['Z-ICE']?.outcome).toBe('bin')
    expect(outcomes['Z-KEEP']?.outcome).toBe('refreeze')
  })

  it('Z9: a 3 h old cold reading is too old for meat and leaves vegetables 3 h', () => {
    const w = withReading(withCut(mixed(), at(8), at(17)), freezerAt(at(15), 3, false))
    const { after } = check(w, 'thawed', at(18))
    expect(statusIn(after, 'Z-A', at(18)).status).toBe('past')
    expect(statusIn(after, 'Z-VEG', at(18))).toMatchObject({ status: 'use-now', left: 3 * HOUR })
  })

  it('Z10: changing Full to Half-full with 30 h used is past its time', () => {
    const w = withCut(one('full'), at(0), at(30))
    const changed = { ...w, fills: [...w.fills, { id: 'c', at: at(31), fill: 'half' as const }] }
    expect(stateOf(only(changed), changed, at(31))).toMatchObject({
      budget: 24 * HOUR,
      status: 'past',
    })
  })

  it('Z11: changing Half-full to Full keeps 24 h until cleared', () => {
    const w = withCut(one('half'), at(0), at(10))
    const changed = { ...w, fills: [...w.fills, { id: 'c', at: at(11), fill: 'full' as const }] }
    expect(stateOf(only(changed), changed, at(12)).budget).toBe(24 * HOUR)
    const { after } = check(changed, 'hard', at(13))
    expect(stateOf(only(after), after, at(13)).budget).toBe(48 * HOUR)
  })

  it('Z12: an item added 2 h into a 5 h cut has used 3 h', () => {
    const w = withCut(world([item({ cls: 'Z-A', addedAt: at(3) })]), at(1), at(6))
    expect(usedBy(only(w), w, at(6))).toBe(3 * HOUR)
  })

  it('Z13: Still hard with a 6 °C reading is decided by the reading', () => {
    const now = at(19)
    const { outcomes } = check(withCut(mixed(), at(8), at(18)), 'hard', now, freezerAt(now, 6))
    expect(outcomes['Z-A']?.outcome).toBe('past')
    expect(outcomes['Z-ICE']?.outcome).toBe('bin')
  })

  it('Z14: Still hard does not clear an item at 48 h', () => {
    const { after } = check(withCut(one('full'), at(0), at(48)), 'hard', at(49))
    expect(stateOf(only(after), after, at(49)).status).toBe('past')
  })

  it('Z15: a cold freezer reading during a cut clears nothing', () => {
    const w = withReading(withCut(one('full'), at(0)), freezerAt(at(6), -10, false))
    expect(stateOf(only(w), w, at(6))).toMatchObject({ used: 6 * HOUR, budget: 48 * HOUR })
  })

  it('Z16: 6 °C ten hours into a cut leaves 2 h, 6 h and nothing', () => {
    const w = withReading(withCut(mixed(), at(0)), freezerAt(at(10), 6, false))
    expect(statusIn(w, 'Z-A', at(10)).left).toBe(2 * HOUR)
    expect(statusIn(w, 'Z-VEG', at(10)).left).toBe(6 * HOUR)
    expect(statusIn(w, 'Z-ICE', at(10)).status).toBe('past')
    expect(statusIn(w, 'Z-KEEP', at(10)).used).toBe(0)
  })

  it('Z17: Thawed with a 3 °C reading is treated as Soft', () => {
    const now = at(31)
    const { after } = check(withCut(mixed(), at(0), at(30)), 'thawed', now, freezerAt(now, 3))
    expect(statusIn(after, 'Z-A', now).status).toBe('cold')
    expect(statusIn(after, 'Z-VEG', now).status).toBe('cold')
  })

  it('Z18: a Use now item not settled by its use-by time is past', () => {
    const w = world([item({ cls: 'Z-A', useBy: at(18, 30) })])
    expect(stateOf(only(w), w, at(18, 29)).status).toBe('use-now')
    expect(stateOf(only(w), w, at(18, 30)).status).toBe('past')
  })

  it('Z19: an item cooked 1 h into a 5 h cut stops counting and is logged as used in time', () => {
    const open = withCut(one('full'), at(1))
    const w = settle(open, only(open).id, 'used', at(2))
    expect(usedBy(only(w), w, at(6))).toBe(HOUR)
    const ended = { ...w, cuts: w.cuts.map((c) => ({ ...c, end: at(6) })) }
    const [cut] = ended.cuts
    if (!cut) throw new Error('No cut')
    expect(logEntryFor(cut, ended, at(6), true).outcomes.used.kg).toBe(1)
  })
})
