import { useState } from 'preact/hooks'
import { HOUR, MINUTE } from '../engine/index.ts'
import { useView } from './context.ts'
import { Dialog } from './Dialog.tsx'

const AGO_MINUTES = [0, 5, 15, 30]

/** The most recent moment today or yesterday that reads as this clock time. */
function lastTimeReading(text: string, now: number): number | null {
  const [hours, minutes] = text.split(':').map(Number)
  if (hours === undefined || minutes === undefined || Number.isNaN(hours + minutes)) return null
  const today = new Date(now).setHours(hours, minutes, 0, 0)
  return today <= now ? today : today - 24 * HOUR
}

export function LightGone({ onClose }: { onClose: () => void }) {
  const { session } = useView()
  const [time, setTime] = useState('')
  const start = (at: number) => {
    session.lightGone('button', at)
    onClose()
  }
  const chosen = lastTimeReading(time, session.now())
  return (
    <Dialog title="When did the light go?" onClose={onClose}>
      <div class="stack">
        {AGO_MINUTES.map((minutes) => (
          <button
            key={minutes}
            type="button"
            class={minutes === 0 ? 'primary' : ''}
            onClick={() => start(session.now() - minutes * MINUTE)}
          >
            {minutes === 0 ? 'Just now' : `${minutes} minutes ago`}
          </button>
        ))}
        <form
          class="inline"
          onSubmit={(event) => {
            event.preventDefault()
            if (chosen !== null) start(chosen)
          }}
        >
          <label class="field">
            <span>At a time you choose</span>
            <input
              type="time"
              value={time}
              onInput={(event) => setTime(event.currentTarget.value)}
            />
          </label>
          <button type="submit" disabled={chosen === null}>
            Start from then
          </button>
        </form>
      </div>
    </Dialog>
  )
}
