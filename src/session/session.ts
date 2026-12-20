import type { Beat } from '../detection/heartbeat.ts'
import { type Cut, type CutSource, openCutOf } from '../engine/index.ts'
import { openStore, type Store } from '../store/store.ts'
import type { Clock } from './clock.ts'
import type { Saved, Settings } from './saved.ts'
import { SENSOR_OFF, type SensorState, startSensor } from './sensor.ts'
import * as transitions from './transitions.ts'

interface SessionOptions {
  database: string
  clock: Clock
  isDemo: boolean
}

/** One freezer being watched: its records, its clock and its sensor. Demo and real never share one. */
export class Session {
  readonly isDemo: boolean
  readonly clock: Clock
  saved: Saved
  sensor: SensorState = SENSOR_OFF
  /** False when the browser refuses storage. */
  lasting: boolean
  readonly #store: Store
  readonly #listeners = new Set<() => void>()
  #watching = false

  private constructor(options: SessionOptions, store: Store, saved: Saved, lasting: boolean) {
    this.isDemo = options.isDemo
    this.clock = options.clock
    this.#store = store
    this.saved = saved
    this.lasting = lasting
    store.onOutsideChange(() => void this.#reload())
  }

  static async open(options: SessionOptions): Promise<Session> {
    const { store, lasting } = await openStore(options.database)
    return new Session(options, store, await store.load(), lasting)
  }

  now(): number {
    return this.clock.now()
  }

  get openCut(): Cut | null {
    return openCutOf(this.saved.world.cuts)
  }

  subscribe(listener: () => void): () => void {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  update(change: (saved: Saved) => Saved): void {
    const next = change(this.saved)
    if (next === this.saved) return
    this.saved = next
    this.#emit()
    this.#store.save(next).catch(() => {
      this.lasting = false
      this.#emit()
    })
  }

  updateSettings(change: Partial<Settings>): void {
    this.update((saved) => ({ ...saved, settings: { ...saved.settings, ...change } }))
  }

  async watch(): Promise<void> {
    if (this.#watching) return
    this.#watching = true
    await startSensor(this, (change) => {
      this.sensor = { ...this.sensor, ...change }
      this.#emit()
    })
  }

  lightGone(source: CutSource, at = this.now()): void {
    this.update((saved) => transitions.lightGone(saved, { id: crypto.randomUUID(), at, source }))
  }

  lightBack(at = this.now(), lastBeatBefore?: number): void {
    const end = lastBeatBefore === undefined ? { at } : { at, lastBeatBefore }
    this.update((saved) => transitions.lightBack(saved, end, this.isDemo))
  }

  /**
   * The page was not running. With a cut already open, the light's return is all it can know.
   * With none, it asks whether the light was out.
   */
  silenceFound(gap: { from: number; to: number }, charging: boolean | null): void {
    if (!this.openCut) {
      this.update((saved) => transitions.silenceFound(saved, { id: crypto.randomUUID(), ...gap }))
    } else if (charging) {
      this.lightBack(gap.to, gap.from)
    }
  }

  clockSteppedBack(stepMs: number): void {
    this.update((saved) => transitions.clockSteppedBack(saved, stepMs))
  }

  lastBeat(): Promise<Beat | null> {
    return this.#store.lastBeat()
  }

  async saveBeat(beat: Beat): Promise<void> {
    try {
      await this.#store.saveBeat(beat)
    } catch {
      this.lasting = false
      this.#emit()
    }
  }

  async #reload(): Promise<void> {
    this.saved = await this.#store.load()
    this.#emit()
  }

  #emit(): void {
    for (const listener of this.#listeners) listener()
  }
}
