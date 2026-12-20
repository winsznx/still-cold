import { describe, expect, it } from 'vitest'
import { DEMO_ITEMS } from '../demo/freezer.ts'
import { at, item, withCut, world } from '../engine/fixtures.ts'
import { HOUR, MINUTE } from '../engine/index.ts'
import { draftMessage } from '../message/message.ts'
import { nowHeadline } from './headline.ts'
import { decide } from './record.ts'

describe('cook-first order', () => {
  it('O1: the shortest time left comes first', () => {
    const w = withCut(
      world([
        item({ id: 'chicken', cls: 'Z-A', addedAt: at(0) }),
        item({ id: 'fish', cls: 'F-USE', addedAt: at(1) }),
      ]),
      at(1),
    )
    expect(decide(w, at(4)).rows.map((r) => r.itemId)).toEqual(['fish', 'chicken'])
  })

  it('O2: equal time left breaks by class', () => {
    const w = world([
      item({ id: 'veg', cls: 'Z-VEG' }),
      item({ id: 'meat', cls: 'Z-A' }),
      item({ id: 'ice', cls: 'Z-ICE' }),
    ])
    expect(decide(withCut(w, at(1)), at(2)).rows.map((r) => r.itemId)).toEqual([
      'ice',
      'meat',
      'veg',
    ])
  })

  it('O3: equal class breaks by weight, heaviest first', () => {
    const w = world([item({ id: 'light', kg: 0.5 }), item({ id: 'heavy', kg: 2 })])
    expect(decide(withCut(w, at(1)), at(2)).rows.map((r) => r.itemId)).toEqual(['heavy', 'light'])
  })

  it('O4: keep-class items are not in the list', () => {
    const record = decide(withCut(world([item({ cls: 'F-KEEP' }), item()]), at(1)), at(2))
    expect(record.rows).toHaveLength(1)
    expect(record.keepers).toHaveLength(1)
  })

  it('O5: the demo freezer opens with three fridge items, 4.5 kg', () => {
    const items = DEMO_ITEMS.map((fields, index) => item({ ...fields, id: `${index}` }))
    const record = decide(withCut(world(items), at(1)), at(1))
    expect(record.firstGroup.map((r) => r.name)).toEqual(['Raw fish', 'Cooked stew', 'Milk'])
    expect(record.firstGroupTotal.kg).toBe(4.5)
    expect(record.saveable.kg).toBe(12)
    expect(record.rows.slice(3).map((r) => r.name)).toEqual([
      'Ice cream',
      'Chicken',
      'Fish',
      'Frozen vegetables',
    ])
  })

  it('O6: a Use now item is first and is the first group by itself', () => {
    const now = at(2)
    const w = withCut(
      world([item({ id: 'fridge' }), item({ id: 'now', cls: 'Z-A', useBy: now + 90 * MINUTE })]),
      at(1),
    )
    expect(decide(w, now).firstGroup.map((r) => r.itemId)).toEqual(['now'])
    expect(decide(w, now).rows.map((r) => r.itemId)).toEqual(['now', 'fridge'])
  })

  it('O7: the list, the headline and the message agree', () => {
    const w = withCut(
      world([item({ name: 'Fish', kg: 2 }), item({ name: 'Minced meat', kg: 1 })]),
      at(13),
    )
    const record = decide(w, at(16, 10))
    const headline = nowHeadline(record, false)
    const message = draftMessage(record, 'last-hour', { demo: false })
    expect(headline.text).toBe('Cook 2 items now and you save 3\u00a0kg.')
    expect(record.firstGroup.map((r) => r.name)).toEqual(['Fish', 'Minced meat'])
    expect(message).toBe(
      '50 minutes left for the fish and the minced meat. Please cook them before 5:00pm.',
    )
    expect(record.firstGroup.every((r) => r.deadline === at(13) + 4 * HOUR)).toBe(true)
  })
})
