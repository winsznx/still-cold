import { describe, expect, it } from 'vitest'
import { at, item, only, withCut, world } from './fixtures.ts'
import {
  answerSilence,
  darknessBetween,
  earnsEntry,
  endOpenCut,
  HOUR,
  MINUTE,
  recordCut,
  setUncertainEnd,
  shiftForClockStep,
  usedBy,
} from './index.ts'

const S = 1_000

describe('power timeline', () => {
  it('P1: charging false then true is one cut of 3 h 35 min, noticed by battery', () => {
    const cuts = endOpenCut(recordCut([], { id: 'a', start: at(13, 5), source: 'battery' }), {
      at: at(16, 40),
    })
    expect(cuts).toHaveLength(1)
    expect(cuts[0]).toMatchObject({ start: at(13, 5), end: at(16, 40), sources: ['battery'] })
  })

  it('P3: a silent period counts in full, unconfirmed, with no log entry', () => {
    const cuts = recordCut([], {
      id: 'gap',
      start: at(13, 5),
      end: at(16, 40) + 10 * S,
      source: 'gap',
      confirmed: false,
    })
    expect(darknessBetween(cuts, at(12), at(17))).toBe(3 * HOUR + 35 * MINUTE + 10 * S)
    expect(cuts.some((cut) => earnsEntry(cut, false))).toBe(false)
  })

  it('P4: answering No removes the silent period and returns the used time', () => {
    const base = withCut(world([item()]), at(9), at(10))
    const silent = {
      ...base,
      cuts: recordCut(base.cuts, {
        id: 'gap',
        start: at(13),
        end: at(15),
        source: 'gap',
        confirmed: false,
      }),
    }
    expect(usedBy(only(silent), silent, at(16))).toBe(3 * HOUR)
    const answered = { ...silent, cuts: answerSilence(silent.cuts, 'gap', false) }
    expect(usedBy(only(answered), answered, at(16))).toBe(HOUR)
  })

  it('P5: a cut whose sensor went silent ends when it returns, and may move back to the last beat', () => {
    const open = recordCut([], { id: 'a', start: at(13, 5), source: 'battery' })
    const ended = endOpenCut(open, { at: at(19, 2), lastBeatBefore: at(17, 20) })
    expect(ended[0]).toMatchObject({ end: at(19, 2), endUncertain: true })
    expect(setUncertainEnd(ended, 'a', at(16))[0]?.end).toBe(at(17, 20))
    expect(setUncertainEnd(ended, 'a', at(18))[0]?.end).toBe(at(18))
  })

  it('P6: a back-dated button cut starts when the user says', () => {
    const cuts = recordCut([], { id: 'a', start: at(14) - 15 * MINUTE, source: 'button' })
    expect(cuts[0]).toMatchObject({ start: at(13, 45), sources: ['button'] })
  })

  it('P7: overlapping battery and manual cuts merge to the earliest start and latest end', () => {
    const battery = recordCut([], { id: 'a', start: at(13, 5), end: at(16, 40), source: 'battery' })
    const cuts = recordCut(battery, { id: 'b', start: at(13), end: at(16, 30), source: 'button' })
    expect(cuts).toHaveLength(1)
    expect(cuts[0]).toMatchObject({ start: at(13), end: at(16, 40) })
  })

  it('P8: a clock set back one hour subtracts nothing and raises a flag', () => {
    const before = withCut(world([item()]), at(13))
    const after = shiftForClockStep(before, HOUR)
    expect(usedBy(only(after), after, at(14))).toBe(usedBy(only(before), before, at(15)))
    expect(after.cuts[0]?.clockSteppedBackMs).toBe(HOUR)
  })

  it('P9: a 40 second cut counts as darkness and earns no entry outside demo', () => {
    const w = withCut(world([item()]), at(13), at(13) + 40 * S)
    expect(usedBy(only(w), w, at(14))).toBe(40 * S)
    const [cut] = w.cuts
    if (!cut) throw new Error('No cut')
    expect(earnsEntry(cut, false)).toBe(false)
    expect(earnsEntry(cut, true)).toBe(true)
  })
})
