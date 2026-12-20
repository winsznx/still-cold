import { describe, expect, it } from 'vitest'
import { at, item, only, reading, withCut, withReading, world } from './fixtures.ts'
import { clearFridge, HOUR, MINUTE, stateOf, usedBy } from './index.ts'

const fridge = () => world([item({ cls: 'F-USE' })])

describe('fridge', () => {
  it('F1: 3 h 59 min into a cut leaves 1 min, Near', () => {
    const w = withCut(fridge(), at(1))
    expect(stateOf(only(w), w, at(4, 59))).toMatchObject({ left: MINUTE, status: 'near' })
  })

  it('F2: 4 h 00 min is past its time', () => {
    const w = withCut(fridge(), at(1))
    expect(stateOf(only(w), w, at(5)).status).toBe('past')
  })

  it('F3: 2 h 30 min and 1 h 30 min with no reading between add up to past', () => {
    const w = withCut(withCut(fridge(), at(1), at(3, 30)), at(8, 30), at(10))
    expect(usedBy(only(w), w, at(10))).toBe(4 * HOUR)
    expect(stateOf(only(w), w, at(10)).status).toBe('past')
  })

  it('F4: 24 h of light clears nothing', () => {
    const w = withCut(withCut(fridge(), at(1), at(4)), at(28))
    expect(usedBy(only(w), w, at(28))).toBe(3 * HOUR)
  })

  it('F5: a 3.5 °C food reading clears, then 3 h leaves 1 h', () => {
    const cold = reading({ at: at(5), celsius: 3.5 })
    const cleared = clearFridge(withReading(withCut(fridge(), at(1), at(4)), cold), cold)
    const w = withCut(cleared, at(6), at(9))
    expect(stateOf(only(w), w, at(9)).left).toBe(HOUR)
  })

  it('F6: 4.0 °C clears and 4.1 °C changes nothing', () => {
    const w = withCut(fridge(), at(1), at(3))
    const exact = reading({ at: at(4), celsius: 4.0 })
    const above = reading({ at: at(4), celsius: 4.1 })
    const usedFollowing = (r: typeof exact) => {
      const next = clearFridge(withReading(w, r), r)
      return usedBy(only(next), next, at(5))
    }
    expect(usedFollowing(exact)).toBe(0)
    expect(usedFollowing(above)).toBe(2 * HOUR)
  })

  it('F7: a cold reading during a cut moves no deadline', () => {
    const cold = reading({ at: at(3), celsius: 3.0, lightOn: false })
    const w = clearFridge(withReading(withCut(fridge(), at(1)), cold), cold)
    expect(stateOf(only(w), w, at(3)).left).toBe(2 * HOUR)
  })

  it('F8: an item already past its time is not cleared', () => {
    const cold = reading({ at: at(6), celsius: 2.0 })
    const w = clearFridge(withReading(withCut(fridge(), at(1), at(5, 10)), cold), cold)
    expect(stateOf(only(w), w, at(6)).status).toBe('past')
  })

  it('F9: 6 °C one hour in moves the deadline from 5:00pm to 4:00pm', () => {
    const warm = reading({ at: at(14), celsius: 6, lightOn: false })
    const w = withReading(withCut(fridge(), at(13)), warm)
    expect(at(14) + stateOf(only(w), w, at(14)).left).toBe(at(16))
  })

  it('F10: 6 °C with 30 min left changes nothing', () => {
    const warm = reading({ at: at(16, 30), celsius: 6, lightOn: false })
    const w = withReading(withCut(fridge(), at(13)), warm)
    expect(at(16, 30) + stateOf(only(w), w, at(16, 30)).left).toBe(at(17))
  })

  it('F11: 6 °C with the light on clears nothing and shortens nothing', () => {
    const warm = reading({ at: at(4), celsius: 6 })
    const w = clearFridge(withReading(withCut(fridge(), at(1), at(3)), warm), warm)
    expect(usedBy(only(w), w, at(5))).toBe(2 * HOUR)
  })

  it('F12: shortened time is carried into the next cut', () => {
    const warm = reading({ at: at(14), celsius: 6, lightOn: false })
    const first = withReading(withCut(fridge(), at(13), at(14, 30)), warm)
    const w = withCut(first, at(20))
    expect(stateOf(only(w), w, at(20)).left).toBe(90 * MINUTE)
  })

  it('F13: a keep-class item never counts', () => {
    const w = withCut(world([item({ cls: 'F-KEEP' })]), at(1), at(11))
    expect(usedBy(only(w), w, at(11))).toBe(0)
  })

  it('F14: an air reading clears nothing, a glass of water on the shelf clears', () => {
    const w = withCut(fridge(), at(1), at(3))
    const usedAfter = (place: 'air' | 'water') => {
      const r = reading({ at: at(4), celsius: 2.0, place })
      const next = clearFridge(withReading(w, r), r)
      return usedBy(only(next), next, at(5))
    }
    expect(usedAfter('air')).toBe(2 * HOUR)
    expect(usedAfter('water')).toBe(0)
  })
})
