import { SPEEDS } from '../demo/demo.ts'
import { EXAMPLE_NAIRA_PER_KG } from '../demo/freezer.ts'
import { TRACES } from '../demo/traces.ts'
import { kg, naira } from '../format.ts'
import { draftMessage, messageKind } from '../message/message.ts'
import { ClockPanel } from './ClockPanel.tsx'
import { CookList } from './CookList.tsx'
import { cookHeadline } from './CookScreen.tsx'
import { useView } from './context.ts'
import { SensorStrip } from './SensorStrip.tsx'

function Controls() {
  const { demo, session, record } = useView()
  if (!demo) return null
  const isCut = record.openCut !== null
  const { hasSignal, charging } = session.sensor
  return (
    <section class="demo-controls" aria-label="Demo controls">
      {!isCut && (
        <>
          {hasSignal && (
            <div class="pull">
              <p class="pull-line">
                {charging ? 'Pull your charger.' : 'Plug in, then pull your charger.'}
              </p>
              <p class="note">Desktop with no battery? Use the buttons below.</p>
            </div>
          )}
          <button type="button" class="primary" onClick={() => demo.startCut('simulated')}>
            SIMULATED cut
          </button>
          {TRACES.map((trace) => (
            <button key={trace.id} type="button" onClick={() => demo.replay(trace)}>
              {trace.label}
            </button>
          ))}
        </>
      )}
      {isCut && (
        <>
          <button type="button" class="primary" onClick={() => demo.endCut()}>
            {record.openCut?.sources.includes('battery')
              ? 'Plug back in, or end the cut'
              : 'End cut'}
          </button>
          <fieldset class="choice speeds">
            <legend>Speed</legend>
            {SPEEDS.map((speed) => (
              <label key={speed}>
                <input
                  type="radio"
                  name="speed"
                  checked={demo.speed === speed}
                  onChange={() => demo.setSpeed(speed)}
                />
                <span class="num">×{speed}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      <button type="button" class="plain" onClick={() => demo.reset()}>
        Reset demo
      </button>
      <p class="note">
        Naira here is an example figure of {naira(EXAMPLE_NAIRA_PER_KG)} per kg, not a market price.
      </p>
    </section>
  )
}

function FirstLook() {
  const view = useView()
  const { record, estimate } = view
  const kind = messageKind(record)
  if (!record.openCut || record.rows.length + record.past.length === 0) return null
  return (
    <section class="first-look">
      <h2>{cookHeadline(view)}</h2>
      <CookList
        rows={[...record.past, ...record.rows].slice(0, 4)}
        ranked={false}
        withActions={false}
      />
      {kind && (
        <blockquote>
          {draftMessage(record, kind, { demo: true, softening: estimate.kind === 'soft' })}
        </blockquote>
      )}
    </section>
  )
}

export function DemoScreen() {
  const { record } = useView()
  return (
    <main class="screen demo-screen">
      <ClockPanel idleHeadline={`Demo freezer: ${kg(record.saveable.kg)} at stake.`} />
      <Controls />
      <FirstLook />
      <SensorStrip />
    </main>
  )
}
