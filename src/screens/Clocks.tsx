import type { ApplianceClock } from '../decision/record.ts'
import { type Appliance, HOUR, NEAR_WINDOW } from '../engine/index.ts'
import { duration, ticking } from '../format.ts'
import { useView } from './context.ts'

const NAMES: Record<Appliance, string> = { fridge: 'Fridge', freezer: 'Freezer' }
/** One division of the bar: an hour on the fridge, six on the freezer. */
const DIVISION: Record<Appliance, number> = { fridge: HOUR, freezer: 6 * HOUR }

function Clock({ appliance, clock }: { appliance: Appliance; clock: ApplianceClock | null }) {
  const { record } = useView()
  if (!clock) {
    const isPast = record.past.some((row) => row.appliance === appliance)
    return (
      <div class="clock" data-tone={isPast ? 'past' : 'empty'}>
        <h2>{NAMES[appliance]}</h2>
        <p class="clock-time">{isPast ? 'Past its time' : 'Nothing at stake'}</p>
      </div>
    )
  }
  const isNear = record.openCut !== null && clock.left <= NEAR_WINDOW[appliance]
  const share = (clock.left / clock.budget) * 100
  const division = (DIVISION[appliance] / clock.budget) * 100
  return (
    <div class="clock" data-tone={isNear ? 'near' : 'cold'}>
      <h2>{NAMES[appliance]}</h2>
      <p class="clock-time">
        <span class="num">{ticking(clock.left)}</span>
        <span class="of">left of {duration(clock.budget)}</span>
      </p>
      <div class="bar" style={{ '--share': `${share}%`, '--division': `${division}%` }} />
    </div>
  )
}

export function Clocks() {
  const { clocks } = useView().record
  return (
    <section class="clocks" aria-label="Time left">
      <Clock appliance="fridge" clock={clocks.fridge} />
      <Clock appliance="freezer" clock={clocks.freezer} />
    </section>
  )
}
