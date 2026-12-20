import { celsius } from '../format.ts'
import { hoursToReach, THAW_RATES, temperatureAfter } from '../thaw/estimate.ts'
import { type CheckedPoint, type CheckedTest, hours } from './summary.ts'

const WIDTH = 400
const HEIGHT = 300
const PAD = { top: 24, right: 14, bottom: 40, left: 40 }
const COLDEST = -20
const WARMEST = 4
const CURVE_STEPS = 40

const round = (value: number) => Number(value.toFixed(1))

function niceMax(longest: number): number {
  return [12, 24, 30, 60].find((limit) => longest <= limit) ?? 60
}

/** One panel per published run: the estimate's band, the published figures, and the misses ringed. */
export function thawChart(test: CheckedTest): string {
  const rates = THAW_RATES[test.fill]
  const crossing = (rate: number) =>
    hoursToReach(test.roomCelsius, test.startCelsius, rate, WARMEST - 2)
  const maxHours = niceMax(
    Math.min(60, Math.max(crossing(rates.slow), ...test.points.map((point) => point.hours))),
  )
  const x = (h: number) => round(PAD.left + (h / maxHours) * (WIDTH - PAD.left - PAD.right))
  const y = (c: number) =>
    round(PAD.top + ((WARMEST - c) / (WARMEST - COLDEST)) * (HEIGHT - PAD.top - PAD.bottom))

  const curve = (rate: number) => {
    const until = Math.min(
      maxHours,
      hoursToReach(test.roomCelsius, test.startCelsius, rate, WARMEST),
    )
    return Array.from({ length: CURVE_STEPS + 1 }, (_, step) => {
      const h = (until * step) / CURVE_STEPS
      return [x(h), y(temperatureAfter(test.roomCelsius, test.startCelsius, rate, h))] as const
    })
  }
  const path = (points: (readonly [number, number])[]) =>
    points.map(([px, py], index) => `${index === 0 ? 'M' : 'L'}${px} ${py}`).join('')
  const slow = curve(rates.slow)
  const fast = curve(rates.fast)
  const corner = [x(maxHours), y(WARMEST)] as const
  const band = `${path([...fast, corner, ...[...slow].reverse()])}Z`

  const missRing = (point: CheckedPoint, edge: 'slow' | 'fast') => {
    const { value, miss } = point[edge]
    if (!miss) return ''
    const [h, c] = point.kind === 'temperature' ? [point.hours, value] : [value, point.celsius]
    if (h > maxHours) return ''
    const predicted = point.kind === 'temperature' ? celsius(value) : hours(value)
    return `<g class="miss"><title>Miss. The ${edge} edge predicts ${predicted}, the published figure is ${point.kind === 'temperature' ? celsius(point.celsius) : hours(point.hours)}.</title>
      <line x1="${x(point.hours)}" y1="${y(point.celsius)}" x2="${x(h)}" y2="${y(c)}"/><circle cx="${x(h)}" cy="${y(c)}" r="7"/></g>`
  }
  const dot = (point: CheckedPoint) =>
    `<circle class="point ${point.basis}" cx="${x(point.hours)}" cy="${y(point.celsius)}" r="5"><title>${celsius(point.celsius)} at ${hours(point.hours)}, ${point.basis}</title></circle>`

  const gridY = [0, -5, -10, -15, -20]
  const gridX = Array.from({ length: 5 }, (_, i) => (maxHours / 4) * i)
  const labelAt = (points: (readonly [number, number])[], share: number) =>
    points[Math.round(points.length * share)] ?? [0, 0]
  const [fastX, fastY] = labelAt(fast, 0.72)
  const [slowX, slowY] = labelAt(slow, 0.5)

  return `<svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${test.name}: freezer temperature over ${maxHours} hours, the estimate's slow and fast edges against the published figures. The table below has every value.">
    ${gridY.map((c) => `<line class="grid" x1="${PAD.left}" x2="${WIDTH - PAD.right}" y1="${y(c)}" y2="${y(c)}"/><text class="tick" x="${PAD.left - 6}" y="${y(c) + 4}" text-anchor="end">${String(c).replace('-', '−')}</text>`).join('')}
    ${gridX.map((h) => `<text class="tick" x="${x(h)}" y="${HEIGHT - 20}" text-anchor="middle">${h}</text>`).join('')}
    <text class="tick" x="${PAD.left}" y="12">°C</text>
    <text class="tick" x="${WIDTH - PAD.right}" y="${HEIGHT - 4}" text-anchor="end">hours without power</text>
    <path class="band" d="${band}"/>
    <path class="edge" d="${path(slow)}"/><path class="edge" d="${path(fast)}"/>
    <text class="name" x="${fastX - 8}" y="${fastY}" text-anchor="end">fast</text>
    <text class="name" x="${slowX + 8}" y="${slowY + 14}">slow</text>
    ${test.points.map((point) => missRing(point, 'slow') + missRing(point, 'fast')).join('')}
    ${test.points.map(dot).join('')}
  </svg>`
}
