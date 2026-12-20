import { useState } from 'preact/hooks'
import { SAMPLE_ANSWERS } from '../demo/demo.ts'
import {
  type FeelAnswer,
  fridgeOutcomes,
  type ItemOutcome,
  type Outcome,
  openCutOf,
  settledFeel,
} from '../engine/index.ts'
import { clockTime, duration, kg } from '../format.ts'
import type { Saved } from '../session/saved.ts'
import {
  type CheckAnswers,
  checkConfirmed,
  outcomesOfCheck,
  withCheckReadings,
} from '../session/transitions.ts'
import { CookList } from './CookList.tsx'
import { useView } from './context.ts'
import { Choice, PlaceChoice, parseCelsius } from './ReadingForm.tsx'

const FEELS: { value: FeelAnswer; label: string }[] = [
  { value: 'hard', label: 'Still hard' },
  { value: 'soft', label: 'Soft, with ice crystals or fridge-cold' },
  { value: 'thawed', label: 'Thawed, no ice' },
]
const feelLabel = (feel: FeelAnswer) => FEELS.find((choice) => choice.value === feel)?.label ?? ''

const OUTCOME_WORDS: Record<Outcome, string> = {
  keep: 'Keep',
  'refreeze-or-cook': 'Refreeze or cook',
  refreeze: 'Refreeze',
  'use-now': 'Use now',
  bin: 'Bin',
  past: 'Past its time',
  carried: 'Keep, time carried',
}

const STEPS = [1, 2, 3] as const
type Step = (typeof STEPS)[number]

function previewOutcomes(saved: Saved, answers: CheckAnswers): ItemOutcome[] {
  const read = withCheckReadings(saved, answers)
  const fridgeReading =
    read.world.readings.find((r) => r.at === answers.at && r.appliance === 'fridge') ?? null
  return [
    ...fridgeOutcomes(saved.world, fridgeReading, answers.at),
    ...outcomesOfCheck(read, answers),
  ]
}

function Results({ outcomes }: { outcomes: ItemOutcome[] }) {
  const { session } = useView()
  const listed = outcomes.filter(
    (decided) => decided.rule !== 'Its time ran out before this check.',
  )
  return (
    <ul class="outcomes">
      {listed.map((decided) => {
        const item = session.saved.world.items.find((found) => found.id === decided.itemId)
        if (!item) return null
        return (
          <li key={item.id} data-outcome={decided.outcome}>
            <span>
              <strong>{item.name}</strong> <span class="num">{kg(item.kg)}</span>
            </span>
            <span class="verdict">
              {OUTCOME_WORDS[decided.outcome]}
              {decided.outcome === 'use-now' &&
                decided.useBy &&
                ` before ${clockTime(decided.useBy)}`}
            </span>
            <small>{decided.rule}</small>
          </li>
        )
      })}
    </ul>
  )
}

export function CheckScreen() {
  const view = useView()
  const { session, record, log, now, go } = view
  const sample = session.isDemo ? SAMPLE_ANSWERS : null
  const [id] = useState(() => crypto.randomUUID())
  const [step, setStep] = useState<Step>(1)
  const [fridgeText, setFridgeText] = useState(sample ? String(sample.fridge.celsius) : '')
  const [place, setPlace] = useState(sample?.fridge.place ?? null)
  const [feel, setFeel] = useState<FeelAnswer | null>(sample?.feel ?? null)
  const [freezerText, setFreezerText] = useState('')

  const pending = session.saved.settings.pendingCheck
  const entry = log.find((candidate) => candidate.id === pending)
  if (!entry || openCutOf(session.saved.world.cuts)) {
    return (
      <main class="screen">
        <h1 class="headline" data-testid="headline">
          {kg(record.saveable.kg)} {record.openCut ? 'still saveable' : 'being kept'}.
        </h1>
        <p class="subline">
          {record.openCut
            ? 'The check comes when the light is back.'
            : 'No check is waiting. It opens by itself when the light returns.'}
        </p>
      </main>
    )
  }

  const fridgeCelsius = parseCelsius(fridgeText)
  const freezerCelsius = parseCelsius(freezerText)
  const fridgeReady = fridgeCelsius === null || place !== null
  const ready = fridgeReady && feel !== null
  const answers: CheckAnswers | null =
    ready && feel !== null
      ? {
          id,
          at: now,
          feel,
          fridge:
            fridgeCelsius !== null && place !== null ? { celsius: fridgeCelsius, place } : null,
          freezerCelsius,
        }
      : null
  const decidedFeel = feel === null ? null : settledFeel(feel, freezerCelsius)

  const confirm = () => {
    if (!answers) return
    session.update((saved) => checkConfirmed(saved, answers))
    go('/log')
  }

  return (
    <main class="screen check" data-step={step}>
      <h1 class="headline" data-testid="headline">
        Light is back after {duration(entry.end - entry.start)}. {kg(record.saveable.kg)} can still
        be kept.
      </h1>
      <div class="steps">
        <section class="step step-1">
          <h2>Fridge</h2>
          <label class="field">
            <span>Food temperature, °C (optional)</span>
            <input
              type="text"
              autocomplete="off"
              value={fridgeText}
              onInput={(event) => setFridgeText(event.currentTarget.value)}
            />
          </label>
          <p class="note">Probe in the food, or in a glass of water kept on the shelf.</p>
          {fridgeCelsius !== null && (
            <PlaceChoice name="check-place" place={place} onChoose={setPlace} />
          )}
          {fridgeCelsius !== null && place === 'air' && (
            <p class="note">An air reading is kept in the record. It clears nothing.</p>
          )}
          <button
            type="button"
            class="primary next"
            disabled={!fridgeReady}
            onClick={() => setStep(2)}
          >
            Next: the freezer
          </button>
        </section>
        <section class="step step-2">
          <h2>Freezer</h2>
          <Choice
            legend="How does the food feel?"
            name="feel"
            choices={FEELS}
            value={feel}
            onChoose={setFeel}
          />
          <label class="field">
            <span>Food temperature, °C (optional)</span>
            <input
              type="text"
              autocomplete="off"
              value={freezerText}
              onInput={(event) => setFreezerText(event.currentTarget.value)}
            />
          </label>
          {decidedFeel !== null && decidedFeel !== feel && (
            <p class="note strong">The reading decides: {feelLabel(decidedFeel).toLowerCase()}.</p>
          )}
          <button
            type="button"
            class="primary next"
            disabled={feel === null}
            onClick={() => setStep(3)}
          >
            Next: the result
          </button>
        </section>
        <section class="step step-3">
          <h2>Result</h2>
          {answers ? (
            <Results outcomes={previewOutcomes(session.saved, answers)} />
          ) : (
            <p class="note">Answer the freezer question to see each item.</p>
          )}
          {record.past.length > 0 && (
            <>
              <h3>Past their time</h3>
              <CookList rows={record.past} ranked={false} />
            </>
          )}
          <button type="button" class="primary" disabled={!ready} onClick={confirm}>
            Confirm
          </button>
        </section>
      </div>
      <div class="check-foot">
        {step > 1 && (
          <button type="button" class="plain back" onClick={() => setStep(step === 3 ? 2 : 1)}>
            Back
          </button>
        )}
        <button type="button" class="plain" onClick={() => go('')}>
          Later
        </button>
      </div>
    </main>
  )
}
