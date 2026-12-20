import { describe, expect, it } from 'vitest'
import { decide } from '../decision/record.ts'
import { at, item, world } from '../engine/fixtures.ts'
import { HOUR, stateOf } from '../engine/index.ts'
import { emptySaved, type Saved } from './saved.ts'
import {
  checkConfirmed,
  itemAdded,
  lightBack,
  lightGone,
  readingAdded,
  silenceAnswered,
  silenceFound,
} from './transitions.ts'

const filled = (): Saved => ({
  ...emptySaved(),
  world: world([
    item({ id: 'fish', kg: 2 }),
    item({ id: 'chicken', cls: 'Z-A', kg: 3 }),
    item({ id: 'ice', cls: 'Z-ICE', kg: 1 }),
  ]),
})
const gone = (saved: Saved, time: number, id = 'cut') =>
  lightGone(saved, { id, at: time, source: 'battery' })
const usedOf = (saved: Saved, id: string, now: number) => {
  const found = saved.world.items.find((i) => i.id === id)
  if (!found) throw new Error(`No item ${id}`)
  return stateOf(found, saved.world, now).used
}

describe('session', () => {
  it('opens an entry and a pending check when the light returns, and closes both on confirm', () => {
    const back = lightBack(gone(filled(), at(13)), { at: at(16) }, false)
    expect(back.settings.pendingCheck).toBe('cut')
    expect(back.log[0]?.closedAt).toBeNull()
    const done = checkConfirmed(back, {
      id: 'check',
      at: at(16, 10),
      feel: 'soft',
      fridge: { celsius: 3.5, place: 'food' },
      freezerCelsius: null,
    })
    expect(done.settings.pendingCheck).toBeNull()
    expect(done.log[0]).toMatchObject({
      atStake: { kg: 6 },
      outcomes: { kept: { kg: 5 }, binned: { kg: 1 } },
    })
    expect(usedOf(done, 'fish', at(17))).toBe(0)
    expect(usedOf(done, 'chicken', at(17))).toBe(0)
  })

  it('carries fridge time when the check reading was taken in the air', () => {
    const back = lightBack(gone(filled(), at(13)), { at: at(16) }, false)
    const done = checkConfirmed(back, {
      id: 'check',
      at: at(16, 10),
      feel: 'hard',
      fridge: { celsius: 2, place: 'air' },
      freezerCelsius: null,
    })
    expect(usedOf(done, 'fish', at(17))).toBe(3 * HOUR)
    expect(done.world.readings.map((r) => r.place)).toEqual(['air'])
  })

  it('closes the last entry when the next cut starts', () => {
    const first = lightBack(gone(filled(), at(8)), { at: at(9) }, false)
    const second = gone(first, at(12), 'next')
    expect(second.log[0]?.closedAt).toBe(at(12))
    expect(second.settings.pendingCheck).toBeNull()
  })

  it('makes no entry for a silent period until the user says the light was out', () => {
    const silent = silenceFound(filled(), { id: 'gap', from: at(13), to: at(15) })
    expect(silent.log).toHaveLength(0)
    expect(silenceAnswered(silent, 'gap', false, at(15)).world.cuts).toHaveLength(0)
    const yes = silenceAnswered(silent, 'gap', true, at(15))
    expect(yes.log).toHaveLength(1)
    expect(yes.settings.pendingCheck).toBe('gap')
  })

  it('records a reading taken in the dark without clearing', () => {
    const read = readingAdded(gone(filled(), at(13)), {
      id: 'r',
      at: at(14),
      appliance: 'fridge',
      celsius: 2,
      place: 'food',
    })
    expect(read.world.readings[0]?.lightOn).toBe(false)
    expect(decide(read.world, at(14)).clocks.fridge?.left).toBe(3 * HOUR)
  })

  it('does not count an earlier cut against food added after it', () => {
    const later = itemAdded(
      lightBack(gone(filled(), at(8)), { at: at(11) }, false),
      item({ id: 'new', addedAt: at(12) }),
    )
    expect(usedOf(later, 'new', at(13))).toBe(0)
  })
})
