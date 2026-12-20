export interface Clock {
  now(): number
}

export const deviceClock: Clock = { now: () => Date.now() }

/** A clock the demo can speed up or set to another moment. It never jumps when the speed changes. */
export class DemoClock implements Clock {
  #realAnchor = Date.now()
  #anchor = this.#realAnchor
  #speed = 1

  now(): number {
    return this.#anchor + (Date.now() - this.#realAnchor) * this.#speed
  }

  get speed(): number {
    return this.#speed
  }

  setSpeed(speed: number): void {
    this.set(this.now(), speed)
  }

  set(now: number, speed = this.#speed): void {
    this.#anchor = now
    this.#realAnchor = Date.now()
    this.#speed = speed
  }
}
