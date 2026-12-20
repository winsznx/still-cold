import { describe, expect, it } from 'vitest'
import { at, item, withCut, world } from './fixtures.ts'
import { logEntryFor, savedOf, settle, type World } from './index.ts'

function closedEntry(w: World, closeAt: number) {
  const [cut] = w.cuts
  if (!cut) throw new Error('No cut')
  return logEntryFor(cut, w, closeAt, true)
}

describe('loss log', () => {
  it('G1: 4 kg cooked, 5 kg kept and 1 kg binned is 9 of 10 kg saved', () => {
    let w = world([
      item({ id: 'cooked', kg: 4 }),
      item({ id: 'kept', kg: 5, cls: 'Z-A' }),
      item({ id: 'binned', kg: 1 }),
    ])
    w = withCut(w, at(13), at(16))
    w = settle(w, 'cooked', 'used', at(14))
    w = settle(w, 'binned', 'binned', at(16, 10))
    w = { ...w, items: w.items.map((i) => (i.id === 'kept' ? { ...i, clearedAt: at(16, 15) } : i)) }
    const entry = closedEntry(w, at(16, 20))
    expect(entry.atStake.kg).toBe(10)
    expect(entry.outcomes.used.kg).toBe(4)
    expect(entry.outcomes.kept.kg).toBe(5)
    expect(entry.outcomes.binned.kg).toBe(1)
    expect(savedOf(entry).kg).toBe(9)
  })

  it('G2: used 20 minutes after its deadline is neither saved nor binned', () => {
    const w = settle(withCut(world([item({ id: 'a' })]), at(13), at(18)), 'a', 'used', at(17, 20))
    const entry = closedEntry(w, at(18))
    expect(entry.outcomes['used-late'].kg).toBe(1)
    expect(savedOf(entry).kg).toBe(0)
    expect(entry.outcomes.binned.kg).toBe(0)
  })

  it('G3: kg totals are complete and naira counts only valued items, and says how many are not', () => {
    const w = withCut(
      world([item({ kg: 2, naira: 8_000 }), item({ kg: 3, naira: null })]),
      at(13),
      at(14),
    )
    expect(closedEntry(w, at(14)).atStake).toEqual({ kg: 5, naira: 8_000, unpriced: 1 })
  })

  it('G4: past its time and unsettled at close is undecided', () => {
    const entry = closedEntry(withCut(world([item()]), at(13), at(18)), at(18, 5))
    expect(entry.outcomes.undecided.kg).toBe(1)
    expect(savedOf(entry).kg).toBe(0)
    expect(entry.outcomes.binned.kg).toBe(0)
  })
})
