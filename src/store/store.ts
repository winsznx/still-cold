import type { Beat } from '../detection/heartbeat.ts'
import type { Check, LogEntry } from '../engine/index.ts'
import { HOUR } from '../engine/limits.ts'
import type { Cut, FillChange, Item, Reading } from '../engine/types.ts'
import { emptySaved, type Saved, type Settings } from '../session/saved.ts'
import { openDatabase, readAll, readLast, write } from './idb.ts'

export interface Store {
  load(): Promise<Saved>
  save(saved: Saved): Promise<void>
  lastBeat(): Promise<Beat | null>
  saveBeat(beat: Beat): Promise<void>
  /** Calls back when another tab saves. */
  onOutsideChange(listener: () => void): void
}

const KEEP_BEATS_MS = 48 * HOUR
const RECORD_STORES = ['items', 'cuts', 'readings', 'fills', 'checks', 'log'] as const

class IndexedDbStore implements Store {
  readonly #db: IDBDatabase
  readonly #channel: BroadcastChannel

  constructor(db: IDBDatabase) {
    this.#db = db
    this.#channel = new BroadcastChannel(db.name)
  }

  async load(): Promise<Saved> {
    const db = this.#db
    const [settings, items, cuts, readings, fills, checks, log] = await Promise.all([
      readAll<Settings>(db, 'settings'),
      readAll<Item>(db, 'items'),
      readAll<Cut>(db, 'cuts'),
      readAll<Reading>(db, 'readings'),
      readAll<FillChange>(db, 'fills'),
      readAll<Check>(db, 'checks'),
      readAll<LogEntry>(db, 'log'),
    ])
    return {
      settings: settings[0] ?? emptySaved().settings,
      world: { items, cuts, readings, fills },
      checks,
      log,
    }
  }

  async save({ settings, world, checks, log }: Saved): Promise<void> {
    const records = { ...world, checks, log }
    await write(this.#db, ['settings', ...RECORD_STORES], (store) => {
      store('settings').put(settings)
      for (const name of RECORD_STORES) {
        store(name).clear()
        for (const record of records[name]) store(name).put(record)
      }
    })
    this.#channel.postMessage('saved')
  }

  lastBeat(): Promise<Beat | null> {
    return readLast<Beat>(this.#db, 'beats')
  }

  async saveBeat(beat: Beat): Promise<void> {
    await write(this.#db, ['beats'], (store) => {
      store('beats').delete(IDBKeyRange.lowerBound(beat.at, true))
      store('beats').delete(IDBKeyRange.upperBound(beat.at - KEEP_BEATS_MS))
      store('beats').put(beat)
    })
  }

  onOutsideChange(listener: () => void): void {
    this.#channel.onmessage = listener
  }
}

class MemoryStore implements Store {
  #saved = emptySaved()
  #beat: Beat | null = null

  async load(): Promise<Saved> {
    return this.#saved
  }

  async save(saved: Saved): Promise<void> {
    this.#saved = saved
  }

  async lastBeat(): Promise<Beat | null> {
    return this.#beat
  }

  async saveBeat(beat: Beat): Promise<void> {
    this.#beat = beat
  }

  onOutsideChange(): void {}
}

export interface OpenedStore {
  store: Store
  /** False when the browser refused storage, so nothing outlives the tab. */
  lasting: boolean
}

export async function openStore(name: string): Promise<OpenedStore> {
  try {
    const db = await openDatabase(name, {
      settings: 'id',
      items: 'id',
      cuts: 'id',
      readings: 'id',
      fills: 'id',
      checks: 'id',
      log: 'id',
      beats: 'at',
    })
    return { store: new IndexedDbStore(db), lasting: true }
  } catch {
    return { store: new MemoryStore(), lasting: false }
  }
}
