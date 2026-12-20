import type { CutSource, FeelAnswer, ReadingPlace } from '../engine/index.ts'
import { DemoClock } from '../session/clock.ts'
import { emptySaved } from '../session/saved.ts'
import { Session } from '../session/session.ts'
import { DEMO_FILL, DEMO_ITEMS } from './freezer.ts'
import type { Trace } from './traces.ts'

export const SPEEDS = [1, 60, 600] as const
const REPLAY_SPEED = 600
const STOCKED_BEFORE_MS = 60 * 60_000
const TICK_MS = 100

/** Sample answers for the power-back check, so a judge finishes it in three taps. */
export const SAMPLE_ANSWERS: {
  fridge: { celsius: number; place: ReadingPlace }
  feel: FeelAnswer
} = { fridge: { celsius: 3.5, place: 'water' }, feel: 'soft' }

export class Demo {
  readonly session: Session
  readonly #clock: DemoClock
  replaying: Trace | null = null

  private constructor(session: Session, clock: DemoClock) {
    this.session = session
    this.#clock = clock
  }

  static async open(): Promise<Demo> {
    const clock = new DemoClock()
    const session = await Session.open({ database: 'still-cold-demo', clock, isDemo: true })
    const demo = new Demo(session, clock)
    demo.reset()
    setInterval(() => demo.#endReplayWhenDue(), TICK_MS)
    return demo
  }

  get speed(): number {
    return this.#clock.speed
  }

  setSpeed(speed: number): void {
    this.#clock.setSpeed(speed)
    this.session.updateSettings({})
  }

  reset(startAt = Date.now()): void {
    this.replaying = null
    this.#clock.set(startAt, 1)
    const addedAt = startAt - STOCKED_BEFORE_MS
    this.session.update(() => {
      const saved = emptySaved()
      return {
        ...saved,
        settings: { ...saved.settings, setupDone: true },
        world: {
          ...saved.world,
          fills: [{ id: 'demo-fill', at: addedAt, fill: DEMO_FILL }],
          items: DEMO_ITEMS.map((item, index) => ({
            ...item,
            id: `demo-${index}`,
            addedAt,
            clearedAt: null,
            useBy: null,
            settledAs: null,
            settledAt: null,
          })),
        },
      }
    })
  }

  startCut(source: CutSource): void {
    this.session.lightGone(source)
  }

  endCut(): void {
    this.replaying = null
    this.#clock.setSpeed(1)
    this.session.lightBack()
  }

  replay(trace: Trace): void {
    this.reset(trace.start)
    this.replaying = trace
    this.session.lightGone('replay', trace.start)
    this.#clock.setSpeed(REPLAY_SPEED)
  }

  #endReplayWhenDue(): void {
    if (!this.session.openCut) {
      if (this.#clock.speed !== 1) this.#clock.setSpeed(1)
      return
    }
    if (this.replaying && this.session.now() >= this.replaying.end) {
      this.#clock.set(this.replaying.end, 1)
      this.session.lightBack(this.replaying.end)
    }
  }
}
