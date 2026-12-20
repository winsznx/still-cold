import { describe, expect, it } from 'vitest'
import published from '../../evidence/published-tests.json'
import type { Trial } from '../detection/trials.ts'
import { detectionRows, type PublishedTest, summarise } from './summary.ts'

const files = {
  trials: [],
  tests: published.tests as PublishedTest[],
  realCuts: [],
  outsideRun: null,
}

describe('evidence summary', () => {
  it('reproduces the published check, misses included', () => {
    const [first, half, full] = summarise(files).thaw
    const rows = first?.points.map((p) => [p.slow.miss, p.fast.miss])
    expect(rows).toEqual([
      [true, true],
      [false, true],
      [false, true],
      [false, true],
    ])
    expect(first?.points[0]?.slow.off).toBeCloseTo(2.6, 1)
    expect(summarise(files).thawWorstMissCelsius).toBeCloseTo(9.1, 1)
    expect(half?.points[0]?.slow.value).toBeCloseTo(24.4, 1)
    expect(full?.points[0]?.slow.value).toBeCloseTo(49.1, 1)
    expect(half?.points[0]?.fast.miss).toBe(false)
  })

  it('shows no number where nothing was run', () => {
    const summary = summarise(files)
    expect(summary.headline).toBeNull()
    expect(summary.kgSaved).toBeNull()
    expect(summary.detection.every((row) => row.result === null && row.notRun)).toBe(true)
  })

  it('counts a pull that was not noticed as a miss', () => {
    const pull = (delay: number | null): Trial => ({
      id: String(delay),
      signal: 'battery',
      browser: 'Chrome',
      deviceClass: 'computer',
      markedAt: 1_000,
      noticedAt: delay === null ? null : 1_000 + delay,
      recordedStart: delay === null ? null : 1_000 + delay,
      note: '',
    })
    const trials = [pull(400), pull(600), pull(null)]
    expect(detectionRows(trials)[0]?.result).toMatchObject({ trials: 3, noticed: 2, medianMs: 500 })
    expect(summarise({ ...files, trials }).headline).toMatchObject({ trials: 3, misses: 1 })
  })
})
