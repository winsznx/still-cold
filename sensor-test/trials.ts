import type { DeviceClass } from '../src/detection/device.ts'

export type TrialSignal = 'battery' | 'poll' | 'poll-hidden' | 'gap' | 'button'

export interface Trial {
  id: string
  signal: TrialSignal
  browser: string
  deviceClass: DeviceClass
  markedAt: number
  noticedAt: number | null
  recordedStart: number | null
  note: string
}

export const MISS_AFTER_MS = 60_000

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle] as number
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] as number) + upper) / 2
}

export interface TrialSummary {
  trials: number
  noticed: number
  medianMs: number | null
  worstMs: number | null
  worstStartErrorMs: number | null
}

export function summariseTrials(trials: Trial[]): TrialSummary {
  const delays = trials.flatMap((t) => (t.noticedAt === null ? [] : [t.noticedAt - t.markedAt]))
  const startErrors = trials.flatMap((t) =>
    t.recordedStart === null ? [] : [Math.abs(t.recordedStart - t.markedAt)],
  )
  return {
    trials: trials.length,
    noticed: delays.length,
    medianMs: median(delays),
    worstMs: delays.length > 0 ? Math.max(...delays) : null,
    worstStartErrorMs: startErrors.length > 0 ? Math.max(...startErrors) : null,
  }
}
