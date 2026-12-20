import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { at, item, withCut, world } from '../engine/fixtures.ts'
import { HOUR } from '../engine/limits.ts'
import { emptySaved } from '../session/saved.ts'
import { openStore } from './store.ts'

const beat = (time: number) => ({ at: time, charging: true, visible: true, screenLockHeld: true })

describe('store', () => {
  it('returns what was saved, and keeps databases apart', async () => {
    const { store, lasting } = await openStore('a')
    const saved = { ...emptySaved(), world: withCut(world([item({ id: 'x' })]), at(1)) }
    await store.save(saved)
    expect(lasting).toBe(true)
    expect(await store.load()).toEqual(saved)
    expect((await (await openStore('b')).store.load()).world.items).toEqual([])
  })

  it('keeps 48 hours of beats, and drops later ones when the clock moves back', async () => {
    const { store } = await openStore('beats')
    await store.saveBeat(beat(at(0)))
    await store.saveBeat(beat(at(50)))
    expect((await store.lastBeat())?.at).toBe(at(50))
    await store.saveBeat(beat(at(50) - HOUR))
    expect((await store.lastBeat())?.at).toBe(at(49))
  })
})
