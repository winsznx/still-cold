import type { Cut, CutSource, World } from './types.ts'

export function openCutOf(cuts: Cut[]): Cut | null {
  return cuts.find((cut) => cut.end === null) ?? null
}

const endOf = (cut: Cut) => cut.end ?? Number.POSITIVE_INFINITY

function mergePair(a: Cut, b: Cut): Cut {
  const last = endOf(a) >= endOf(b) ? a : b
  return {
    ...a,
    end: last.end,
    sources: [...new Set([...a.sources, ...b.sources])],
    endUncertain: last.endUncertain,
    endFloor: last.endFloor,
    clockSteppedBackMs: Math.max(a.clockSteppedBackMs, b.clockSteppedBackMs),
  }
}

/**
 * One record per cut: the earliest start and the latest end win.
 * A cut the user has not confirmed stays apart, so answering "No" removes only that span.
 */
export function mergeCuts(cuts: Cut[]): Cut[] {
  const merge = (group: Cut[]) => {
    const merged: Cut[] = []
    for (const cut of [...group].sort((a, b) => a.start - b.start)) {
      const previous = merged.at(-1)
      if (previous && cut.start <= endOf(previous)) {
        merged[merged.length - 1] = mergePair(previous, cut)
      } else {
        merged.push(cut)
      }
    }
    return merged
  }
  return [
    ...merge(cuts.filter((cut) => cut.confirmed)),
    ...merge(cuts.filter((cut) => !cut.confirmed)),
  ].sort((a, b) => a.start - b.start)
}

interface NewCut {
  id: string
  start: number
  end?: number | null
  source: CutSource
  confirmed?: boolean
}

function newCut({ id, start, end = null, source, confirmed = true }: NewCut): Cut {
  return {
    id,
    start,
    end,
    sources: [source],
    confirmed,
    endUncertain: false,
    endFloor: null,
    clockSteppedBackMs: 0,
  }
}

export function recordCut(cuts: Cut[], cut: NewCut): Cut[] {
  return mergeCuts([...cuts, newCut(cut)])
}

interface CutEnd {
  at: number
  /** Set when the sensor was silent and only knows the power is on now. */
  lastBeatBefore?: number
}

export function endOpenCut(cuts: Cut[], { at, lastBeatBefore }: CutEnd): Cut[] {
  return cuts.map((cut) => {
    if (cut.end !== null) return cut
    const uncertain = lastBeatBefore !== undefined
    return {
      ...cut,
      end: Math.max(at, cut.start),
      endUncertain: uncertain,
      endFloor: uncertain ? Math.max(lastBeatBefore, cut.start) : null,
    }
  })
}

/** Moves an uncertain end earlier, never before the last heartbeat and never later. */
export function setUncertainEnd(cuts: Cut[], id: string, at: number): Cut[] {
  return cuts.map((cut) => {
    if (cut.id !== id || !cut.endUncertain || cut.end === null || cut.endFloor === null) return cut
    return { ...cut, end: Math.min(cut.end, Math.max(at, cut.endFloor)) }
  })
}

export function answerSilence(cuts: Cut[], id: string, lightWasOut: boolean): Cut[] {
  if (!lightWasOut) return cuts.filter((cut) => cut.id !== id)
  return mergeCuts(cuts.map((cut) => (cut.id === id ? { ...cut, confirmed: true } : cut)))
}

/** Total darkness inside [from, to]. Overlapping spans count once. */
export function darknessBetween(cuts: Cut[], from: number, to: number): number {
  let covered = from
  let total = 0
  for (const cut of [...cuts].sort((a, b) => a.start - b.start)) {
    const start = Math.max(cut.start, covered)
    const end = Math.min(endOf(cut), to)
    if (end > start) {
      total += end - start
      covered = end
    }
  }
  return total
}

/**
 * The device clock jumped back by `stepMs`. Every recorded time moves back with it, so each
 * elapsed span stays what it was and no darkness is lost.
 */
export function shiftForClockStep(world: World, stepMs: number): World {
  const back = (at: number) => at - stepMs
  const maybe = (at: number | null) => (at === null ? null : back(at))
  return {
    items: world.items.map((item) => ({
      ...item,
      addedAt: back(item.addedAt),
      clearedAt: maybe(item.clearedAt),
      useBy: maybe(item.useBy),
      settledAt: maybe(item.settledAt),
    })),
    cuts: world.cuts.map((cut) => ({
      ...cut,
      start: back(cut.start),
      end: maybe(cut.end),
      endFloor: maybe(cut.endFloor),
      clockSteppedBackMs:
        cut.end === null ? cut.clockSteppedBackMs + stepMs : cut.clockSteppedBackMs,
    })),
    readings: world.readings.map((reading) => ({ ...reading, at: back(reading.at) })),
    fills: world.fills.map((change) => ({ ...change, at: back(change.at) })),
  }
}
