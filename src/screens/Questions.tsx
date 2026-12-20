import { useState } from 'preact/hooks'
import { clockTime, dayTime, duration } from '../format.ts'
import { clockFlagSeen, silenceAnswered, uncertainEndSet } from '../session/transitions.ts'
import { useView } from './context.ts'

/** Things only the user knows: what happened while the device was off, or when its clock moved. */
export function Questions() {
  const { session, now } = useView()
  const { cuts } = session.saved.world
  const [keptEnd, setKeptEnd] = useState<string | null>(null)
  const silent = cuts.find((cut) => !cut.confirmed)
  if (silent?.end) {
    const answer = (wasOut: boolean) =>
      session.update((saved) => silenceAnswered(saved, silent.id, wasOut, now))
    return (
      <section class="question">
        <p>
          This device was off from {dayTime(silent.start, now)} to {dayTime(silent.end, now)}. Was
          the light out?
        </p>
        <div class="buttons">
          <button type="button" class="primary" onClick={() => answer(true)}>
            Yes
          </button>
          <button type="button" onClick={() => answer(false)}>
            No, the light stayed on
          </button>
        </div>
      </section>
    )
  }

  const stepped = cuts.find((cut) => cut.clockSteppedBackMs > 0)
  if (stepped) {
    return (
      <section class="question">
        <p>
          This device’s clock moved back {duration(stepped.clockSteppedBackMs)}. The count was kept,
          so the cut now reads as starting at {dayTime(stepped.start, now)}.
        </p>
        <button type="button" onClick={() => session.update(clockFlagSeen)}>
          That is right
        </button>
      </section>
    )
  }

  const uncertain = cuts.find(
    (cut) => cut.endUncertain && cut.id === session.saved.settings.pendingCheck,
  )
  if (!uncertain?.end || uncertain.endFloor === null || uncertain.id === keptEnd) return null
  const { id, end, endFloor } = uncertain
  if (end === endFloor) return null
  return (
    <section class="question">
      <p>
        This device stopped at {dayTime(endFloor, now)} and came back at {dayTime(end, now)} with
        the light on. The cut is counted to {clockTime(end)}.
      </p>
      <form
        class="inline"
        onSubmit={(event) => {
          event.preventDefault()
          const value = new FormData(event.currentTarget).get('end')
          const [hours = 0, minutes = 0] = String(value).split(':').map(Number)
          const chosen = new Date(endFloor).setHours(hours, minutes, 0, 0)
          session.update((saved) => uncertainEndSet(saved, id, chosen, now))
          setKeptEnd(id)
        }}
      >
        <label class="field">
          <span>Light came back earlier, at</span>
          <input type="time" name="end" required />
        </label>
        <button type="submit">Set the end</button>
        <button type="button" onClick={() => setKeptEnd(id)}>
          Keep {clockTime(end)}
        </button>
      </form>
    </section>
  )
}
