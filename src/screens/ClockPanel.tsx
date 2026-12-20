import { useState } from 'preact/hooks'
import { carriedSubline, cutSubline, nowHeadline, warmSubline } from '../decision/headline.ts'
import { COLD_CELSIUS } from '../engine/index.ts'
import { nextOffer } from '../message/message.ts'
import type { SensorState } from '../session/sensor.ts'
import { estimateLine } from '../thaw/line.ts'
import { Clocks } from './Clocks.tsx'
import { useView, type View } from './context.ts'
import { LightGone } from './LightGone.tsx'
import { Questions } from './Questions.tsx'

function idleSubline({ hasSignal, charging }: SensorState): string {
  if (hasSignal && charging) return 'The light is on. The clock starts by itself when it goes.'
  if (hasSignal) return 'Plug this device in, and the clock starts by itself when the light goes.'
  return 'The light is on.'
}

function sublineFor({ record, session, now }: View): string {
  const { openCut } = record
  if (!openCut) {
    return carriedSubline(record) || idleSubline(session.sensor)
  }
  const warm = session.saved.world.readings
    .filter((r) => r.at >= openCut.start && !r.lightOn && r.celsius > COLD_CELSIUS)
    .sort((a, b) => a.at - b.at)
    .at(-1)
  const since = cutSubline(openCut, now)
  return warm ? `${since} ${warmSubline(warm, record)}` : since
}

const OFFER_TEXT = {
  start: 'The plan is written.',
  soft: 'The freezer is softening. A new plan is written.',
  'last-hour': 'One hour or less to go. The message is written.',
}

function MessageOffer() {
  const { record, estimate, session, go } = useView()
  const { offered } = session.saved.settings
  const offer = nextOffer(record, estimate.kind === 'soft', new Set(offered))
  if (!offer) return null
  const markOffered = () => session.updateSettings({ offered: [...offered, offer.id] })
  const moment = offer.id.slice(offer.id.lastIndexOf(':') + 1) as keyof typeof OFFER_TEXT
  return (
    <div class="offer">
      <p>{OFFER_TEXT[moment]}</p>
      <button
        type="button"
        onClick={() => {
          markOffered()
          go('/message')
        }}
      >
        Read it
      </button>
      <button type="button" class="plain" onClick={markOffered}>
        Not now
      </button>
    </div>
  )
}

/** The live clock. The demo shows the same panel beside its controls. */
export function ClockPanel({ idleHeadline }: { idleHeadline?: string }) {
  const view = useView()
  const { record, estimate, session, href } = view
  const [askingWhen, setAskingWhen] = useState(false)
  const headline = nowHeadline(record, estimate.kind === 'soft')
  const line = estimateLine(estimate)
  const manualOnly = session.sensor.hasSignal === false && !session.isDemo
  const text = headline.state === 'watching' && idleHeadline ? idleHeadline : headline.text
  return (
    <section class="now" data-state={headline.state}>
      <div class="now-head">
        <Questions />
        <h1 class="headline" data-testid="headline">
          {text}
        </h1>
        <p class="subline">{sublineFor(view)}</p>
      </div>
      <div class="now-clocks">
        <Clocks />
        {line && (
          <p class="estimate" data-testid="estimate">
            {line}
          </p>
        )}
      </div>
      <div class="now-actions">
        {!session.isDemo && <MessageOffer />}
        {manualOnly && (
          <div class="buttons">
            <button
              type="button"
              class="primary"
              disabled={record.openCut !== null}
              onClick={() => setAskingWhen(true)}
            >
              Light gone
            </button>
            <button
              type="button"
              class="primary"
              disabled={record.openCut === null}
              onClick={() => session.lightBack()}
            >
              Light back
            </button>
          </div>
        )}
        <div class="buttons">
          <a class={`button ${manualOnly ? '' : 'primary'}`} href={href('/cook')}>
            See what to cook first
          </a>
          <a class="button" href={href('/message')}>
            Send the plan
          </a>
        </div>
      </div>
      {askingWhen && <LightGone onClose={() => setAskingWhen(false)} />}
    </section>
  )
}
