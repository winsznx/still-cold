import { useState } from 'preact/hooks'
import { browserName } from '../detection/device.ts'
import type { SensorState } from '../session/sensor.ts'
import { useView } from './context.ts'
import { LightGone } from './LightGone.tsx'
import { ReadingForm } from './ReadingForm.tsx'

function powerText(sensor: SensorState, lightOff: boolean): string {
  if (sensor.hasSignal === null) return 'Looking for the power signal'
  if (!sensor.hasSignal) return 'No power signal in this browser'
  if (sensor.charging === false && !lightOff) return 'Not on charge yet. Plug in to start watching'
  return 'Watching the power'
}

const LOCK_TEXT: Record<SensorState['screenLock'], string> = {
  held: 'screen stays on',
  'not-held': 'screen may sleep',
  unsupported: 'screen may sleep',
}

export function SensorStrip() {
  const { session } = useView()
  const [dialog, setDialog] = useState<'reading' | 'gone' | null>(null)
  const { sensor, openCut } = session
  const close = () => setDialog(null)
  return (
    <footer class="strip">
      <p data-testid="sensor">
        {[powerText(sensor, openCut !== null), browserName(), LOCK_TEXT[sensor.screenLock]].join(
          ' · ',
        )}
        {!session.lasting && ' · nothing is stored in this tab'}
      </p>
      <div class="strip-actions">
        <button type="button" class="plain" onClick={() => setDialog('reading')}>
          Add a reading
        </button>
        {sensor.hasSignal && !session.isDemo && (
          <details class="menu">
            <summary>By hand</summary>
            <div class="menu-items">
              <button type="button" disabled={openCut !== null} onClick={() => setDialog('gone')}>
                Light gone
              </button>
              <button type="button" disabled={openCut === null} onClick={() => session.lightBack()}>
                Light back
              </button>
            </div>
          </details>
        )}
      </div>
      {dialog === 'reading' && <ReadingForm onClose={close} />}
      {dialog === 'gone' && <LightGone onClose={close} />}
    </footer>
  )
}
