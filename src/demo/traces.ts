import gridFailures from '../../evidence/grid-failures.json'
import realCuts from '../../evidence/real-cuts.json'
import { duration, shortDate } from '../format.ts'

export interface Trace {
  id: string
  start: number
  end: number
  label: string
  banner: string
}

const REPLAYS_SHOWN = 2
const NO_BREAK = '\u00a0'

export interface CutRecord {
  start: string
  end: string
}

export function tracesFrom(real: CutRecord[], published: CutRecord[]): Trace[] {
  const trace = (record: CutRecord, name: string, note: string): Trace => {
    const start = Date.parse(record.start)
    const end = Date.parse(record.end)
    const title = `REPLAY: ${name} of ${shortDate(start)}`
    return {
      id: record.start,
      start,
      end,
      label: `${title}, ${duration(end - start).replaceAll(' ', NO_BREAK)}`,
      banner: `${title}. ${note}`,
    }
  }
  return [
    ...real.map((cut) => trace(cut, 'real cut', 'Recorded times.')),
    ...published.map((cut) =>
      trace(cut, 'grid failure', 'Times as published, not from one household.'),
    ),
  ].slice(0, REPLAYS_SHOWN)
}

export const TRACES = tracesFrom(realCuts.cuts, gridFailures.failures)
