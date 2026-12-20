import { describe, expect, it } from 'vitest'
import { at, item, only, reading, withCut, withReading, world } from '../engine/fixtures.ts'
import { HOUR, MINUTE, stateOf } from '../engine/index.ts'
import { estimateFreezer, hoursToReach, THAW_RATES, temperatureAfter } from './estimate.ts'
import { estimateLine } from './line.ts'

const freezer = (celsius: number, time: number) =>
  reading({ appliance: 'freezer', celsius, at: time, lightOn: false })
const START = at(48)
const cutIn = (fill: 'half' | 'full') => withCut(world([item({ cls: 'Z-A' })], { fill }), START)
const kindAt = (fill: 'half' | 'full', after: number) =>
  estimateFreezer(cutIn(fill), 32, START + after).kind

describe('thaw model', () => {
  it('M1: matches the first published test’s fitted rate', () => {
    expect(temperatureAfter(19, -20, 0.026, 3.5)).toBeCloseTo(-16.6, 1)
    expect(temperatureAfter(19, -20, 0.026, 7.5)).toBeCloseTo(-13.0, 1)
    expect(hoursToReach(19, -20, 0.026, -5)).toBeCloseTo(18.4, 1)
    expect(hoursToReach(19, -20, 0.026, 0)).toBeCloseTo(27.3, 1)
  })

  it('M2: the fast edges reach 0 °C at 8 h and 20 h in the second test', () => {
    expect(hoursToReach(20, -18, THAW_RATES.half.fast, 0)).toBeCloseTo(8.0, 1)
    expect(hoursToReach(20, -18, THAW_RATES.full.fast, 0)).toBeCloseTo(20.0, 1)
  })

  it('M3: half-full reaches the soft point between 3 h 45 and 3 h 46', () => {
    expect(kindAt('half', 3 * HOUR + 45 * MINUTE)).toBe('band')
    expect(kindAt('half', 3 * HOUR + 46 * MINUTE)).toBe('soft')
  })

  it('M4: full reaches the soft point between 9 h 22 and 9 h 23', () => {
    expect(kindAt('full', 9 * HOUR + 22 * MINUTE)).toBe('band')
    expect(kindAt('full', 9 * HOUR + 23 * MINUTE)).toBe('soft')
  })

  it('M5: a reading replaces the estimate at once and the estimate continues from it', () => {
    const now = START + 2 * HOUR
    const w = withReading(cutIn('half'), freezer(-12, now))
    expect(estimateLine(estimateFreezer(w, 32, now))).toBe('Freezer −12 °C (measured 2:00am)')
    const later = estimateFreezer(w, 32, now + HOUR)
    expect(later).toMatchObject({
      kind: 'band',
      high: temperatureAfter(32, -12, THAW_RATES.half.fast, 1),
    })
  })

  it('M6: readings and estimates change no budget, deadline or status', () => {
    const plain = cutIn('full')
    const read = withReading(plain, freezer(-2, START + HOUR))
    const now = START + 10 * HOUR
    expect(estimateFreezer(read, 45, now).kind).toBe('soft')
    const { item: _a, ...before } = stateOf(only(plain), plain, now)
    const { item: _b, ...after } = stateOf(only(read), read, now)
    expect(after).toEqual(before)
    expect(after.budget).toBe(48 * HOUR)
  })

  it('M7: past the soft point no number is shown', () => {
    const line = estimateLine(estimateFreezer(cutIn('half'), 32, START + 5 * HOUR))
    expect(line).toBe(
      'Freezer is softening (estimate). Check for ice crystals when the light is back.',
    )
    expect(line).not.toMatch(/\d/)
  })

  it('M8: the soft point uses the fast edge, never the slow one', () => {
    for (const fill of ['half', 'full'] as const) {
      const estimate = estimateFreezer(cutIn(fill), 32, START)
      if (estimate.kind !== 'band') throw new Error('Expected a band')
      expect((estimate.softAt - START) / HOUR).toBeCloseTo(
        hoursToReach(32, -18, THAW_RATES[fill].fast, -5),
      )
      expect(THAW_RATES[fill].fast).toBeGreaterThan(THAW_RATES[fill].slow)
    }
  })

  it('M9: a cut 6 h after the last one has no estimate until there is a reading', () => {
    const w = withCut(withCut(world([item({ cls: 'Z-A' })]), at(1), at(4)), at(10))
    expect(estimateLine(estimateFreezer(w, 32, at(11)))).toBe(
      'Add a freezer reading to see the estimate.',
    )
  })
})
