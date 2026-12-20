import { describe, expect, it } from 'vitest'
import { decide } from '../decision/record.ts'
import { at, item, withCut, world } from '../engine/fixtures.ts'
import { logEntryFor, settle } from '../engine/index.ts'
import { draftMessage, messageKind, nextOffer } from './message.ts'

const BANNED = /unsafe|danger|poison|warning|illness|risk/i

describe('drafted message', () => {
  it('T1: five items are three names and "2 more", in 12-hour time, with no emoji', () => {
    const names = ['Fish', 'Minced meat', 'Beef', 'Turkey', 'Goat meat']
    const w = withCut(world(names.map((name, i) => item({ name, kg: 5 - i }))), at(13, 5))
    const text = draftMessage(decide(w, at(13, 10)), 'plan', { demo: false })
    expect(text).toBe(
      'Light went at 1:05pm. Please cook the fish, the minced meat, the beef and 2 more before 5:05pm. Keep the freezer shut.',
    )
    expect(text).not.toMatch(/\p{Extended_Pictographic}/u)
    expect(text).not.toMatch(BANNED)
  })

  it('T2: a demo message starts with [DEMO]', () => {
    const w = withCut(world([item()]), at(13))
    expect(draftMessage(decide(w, at(13)), 'plan', { demo: true })).toMatch(/^\[DEMO\] /)
  })

  it('T3: the last hour message is offered once, when the first deadline is 60 minutes away', () => {
    const w = withCut(world([item()]), at(13))
    const offered = new Set<string>()
    const offerAt = (now: number) => {
      const offer = nextOffer(decide(w, now), false, offered)
      if (offer) offered.add(offer.id)
      return offer?.kind ?? null
    }
    expect(offerAt(at(13))).toBe('plan')
    expect(offerAt(at(15, 59))).toBeNull()
    expect(offerAt(at(16))).toBe('last-hour')
    expect(offerAt(at(16, 1))).toBeNull()
    expect(draftMessage(decide(w, at(16)), 'last-hour', { demo: false })).toBe(
      'One hour left for the fish. Please cook it before 5:00pm.',
    )
  })

  it('matches the plan example: fridge food first, the freezer till tomorrow', () => {
    const w = withCut(
      world([
        item({ name: 'Fish', kg: 2 }),
        item({ name: 'Minced meat' }),
        item({ name: 'Chicken', cls: 'Z-A' }),
      ]),
      at(13, 5),
    )
    expect(draftMessage(decide(w, at(13, 6)), 'plan', { demo: false })).toBe(
      'Light went at 1:05pm. Please cook the fish and the minced meat before 5:05pm. The chicken in the freezer is fine till tomorrow 1:05pm. Keep the freezer shut.',
    )
  })

  it('writes what happened once the check is done', () => {
    let w = withCut(
      world([
        item({ id: 'fish', name: 'Fish' }),
        item({ id: 'chicken', name: 'Chicken', cls: 'Z-A' }),
        item({ id: 'ice', name: 'Ice cream', cls: 'Z-ICE', action: 'eat' }),
      ]),
      at(13, 5),
      at(19, 17),
    )
    w = settle(settle(w, 'fish', 'used', at(15)), 'ice', 'binned', at(19, 20))
    const [cut] = w.cuts
    if (!cut) throw new Error('No cut')
    const record = decide(w, at(19, 30), logEntryFor(cut, w, at(19, 30), true))
    expect(messageKind(record)).toBe('light-back')
    expect(draftMessage(record, 'light-back', { demo: false })).toBe(
      'Light is back after 6 h 12 min. The chicken stays in the freezer. The fish is cooked. The ice cream went soft and is binned.',
    )
  })
})
