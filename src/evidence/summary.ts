import {
  summariseTrials,
  type Trial,
  type TrialSignal,
  type TrialSummary,
} from '../detection/trials.ts'
import type { Fill } from '../engine/index.ts'
import { hoursToReach, THAW_RATES, temperatureAfter } from '../thaw/estimate.ts'

export interface PublishedPoint {
  kind: 'temperature' | 'time'
  hours: number
  celsius: number
  basis: 'measured' | 'projected'
}

export interface PublishedTest {
  id: string
  name: string
  source: string
  link: string
  roomCelsius: number
  startCelsius: number
  conditions: string
  fill: Fill
  points: PublishedPoint[]
  notes: string
}

export interface Prediction {
  value: number
  /** °C for a temperature, a share of the published time for a time. */
  off: number
  miss: boolean
}

export interface CheckedPoint extends PublishedPoint {
  slow: Prediction
  fast: Prediction
}

export interface CheckedTest extends Omit<PublishedTest, 'points'> {
  points: CheckedPoint[]
}

export interface RealCut {
  start: string
  end: string
  noticedBy: string
  deviceClass: string
  kg?: { atStake: number; used: number; kept: number; binned: number }
  naira?: { atStake: number; used: number; kept: number; binned: number }
}

export interface OutsideRun extends RealCut {
  name: string
  trade: string
  sentence: string | null
  consentOn: string
}

export interface DetectionRow {
  id: string
  signal: string
  where: string
  planned: number
  result: TrialSummary | null
  notRun: string | null
}

export interface EvidenceSummary {
  detection: DetectionRow[]
  headline: { trials: number; medianSeconds: number; worstSeconds: number; misses: number } | null
  realCuts: number
  kgSaved: number | null
  nairaSaved: number | null
  outsideRun: OutsideRun | null
  thaw: CheckedTest[]
  thawWorstMissCelsius: number
}

const MISS_CELSIUS = 2.0
const MISS_SHARE = 0.25

function predict(test: PublishedTest, point: PublishedPoint, rate: number): Prediction {
  if (point.kind === 'temperature') {
    const value = temperatureAfter(test.roomCelsius, test.startCelsius, rate, point.hours)
    const off = Math.abs(value - point.celsius)
    return { value, off, miss: off > MISS_CELSIUS }
  }
  const value = hoursToReach(test.roomCelsius, test.startCelsius, rate, point.celsius)
  const off = Math.abs(value - point.hours) / point.hours
  return { value, off, miss: off > MISS_SHARE }
}

export function checkTest(test: PublishedTest): CheckedTest {
  const rates = THAW_RATES[test.fill]
  return {
    ...test,
    points: test.points.map((point) => ({
      ...point,
      slow: predict(test, point, rates.slow),
      fast: predict(test, point, rates.fast),
    })),
  }
}

interface PlannedRow {
  id: string
  signal: TrialSignal
  label: string
  where: string
  planned: number
  matches: (trial: Trial) => boolean
  notRun: string
}

const on = (browser: string, deviceClass: Trial['deviceClass']) => (trial: Trial) =>
  trial.browser === browser && trial.deviceClass === deviceClass
const anywhere = () => true

const PLANNED: PlannedRow[] = [
  {
    id: 'battery-laptop',
    signal: 'battery',
    label: 'Battery signal',
    where: 'Chrome, laptop',
    planned: 20,
    matches: on('Chrome', 'computer'),
    notRun: 'Not run yet.',
  },
  {
    id: 'battery-phone',
    signal: 'battery',
    label: 'Battery signal',
    where: 'Chrome, Android phone',
    planned: 20,
    matches: on('Chrome', 'phone or tablet'),
    notRun: 'Not run yet.',
  },
  {
    id: 'battery-edge',
    signal: 'battery',
    label: 'Battery signal',
    where: 'Edge, laptop',
    planned: 10,
    matches: on('Edge', 'computer'),
    notRun: 'Not run. Edge was not installed on the test laptop.',
  },
  {
    id: 'poll',
    signal: 'poll',
    label: 'Heartbeat poll, tab in front',
    where: 'Chrome',
    planned: 10,
    matches: anywhere,
    notRun: 'Not run yet.',
  },
  {
    id: 'poll-hidden',
    signal: 'poll-hidden',
    label: 'Heartbeat poll, tab hidden over 5 min',
    where: 'Chrome',
    planned: 5,
    matches: anywhere,
    notRun: 'Not run yet.',
  },
  {
    id: 'gap',
    signal: 'gap',
    label: 'Heartbeat gap, page closed and reopened',
    where: 'Chrome',
    planned: 5,
    matches: anywhere,
    notRun: 'Not run yet.',
  },
  {
    id: 'button',
    signal: 'button',
    label: 'Manual button, tester not warned',
    where: 'Any browser',
    planned: 10,
    matches: anywhere,
    notRun: 'Not run yet.',
  },
]

export function detectionRows(trials: Trial[]): DetectionRow[] {
  return PLANNED.map(({ id, signal, label, where, planned, matches, notRun }) => {
    const mine = trials.filter((trial) => trial.signal === signal && matches(trial))
    const result = mine.length > 0 ? summariseTrials(mine) : null
    return { id, signal: label, where, planned, result, notRun: result ? null : notRun }
  })
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)

export interface EvidenceFiles {
  trials: Trial[]
  tests: PublishedTest[]
  realCuts: RealCut[]
  outsideRun: OutsideRun | null
}

export function summarise({ trials, tests, realCuts, outsideRun }: EvidenceFiles): EvidenceSummary {
  const pulls = summariseTrials(trials.filter((trial) => trial.signal === 'battery'))
  const counted = realCuts.flatMap((cut) => (cut.kg ? [cut.kg.used + cut.kg.kept] : []))
  const priced = realCuts.flatMap((cut) => (cut.naira ? [cut.naira.used + cut.naira.kept] : []))
  const thaw = tests.map(checkTest)
  return {
    detection: detectionRows(trials),
    headline:
      pulls.medianMs === null || pulls.worstMs === null
        ? null
        : {
            trials: pulls.trials,
            medianSeconds: pulls.medianMs / 1000,
            worstSeconds: pulls.worstMs / 1000,
            misses: pulls.trials - pulls.noticed,
          },
    realCuts: realCuts.length,
    kgSaved: counted.length > 0 ? sum(counted) : null,
    nairaSaved: priced.length > 0 ? sum(priced) : null,
    outsideRun,
    thaw,
    thawWorstMissCelsius: Math.max(
      ...thaw
        .flatMap((test) => test.points)
        .filter((point) => point.kind === 'temperature')
        .flatMap((point) => [point.slow.off, point.fast.off]),
    ),
  }
}

export function cutLength(cut: { start: string; end: string }): number {
  return Date.parse(cut.end) - Date.parse(cut.start)
}

export function hours(value: number): string {
  return `${Number(value.toFixed(1))} h`
}
