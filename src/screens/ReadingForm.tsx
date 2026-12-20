import { useState } from 'preact/hooks'
import { type Appliance, COLD_CELSIUS, type ReadingPlace } from '../engine/index.ts'
import { readingAdded } from '../session/transitions.ts'
import { useView } from './context.ts'
import { Dialog } from './Dialog.tsx'

export const PLACES: { place: ReadingPlace; label: string }[] = [
  { place: 'food', label: 'In the food' },
  { place: 'water', label: 'In a glass of water on the shelf' },
  { place: 'air', label: 'In the air' },
]

interface ChoiceProps<T extends string> {
  legend: string
  name: string
  choices: { value: T; label: string }[]
  value: T | null
  onChoose: (value: T) => void
}

export function Choice<T extends string>({
  legend,
  name,
  choices,
  value,
  onChoose,
}: ChoiceProps<T>) {
  return (
    <fieldset class="choice">
      <legend>{legend}</legend>
      {choices.map((choice) => (
        <label key={choice.value}>
          <input
            type="radio"
            name={name}
            checked={value === choice.value}
            onChange={() => onChoose(choice.value)}
          />
          <span>{choice.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function PlaceChoice({
  name,
  place,
  onChoose,
}: {
  name: string
  place: ReadingPlace | null
  onChoose: (place: ReadingPlace) => void
}) {
  return (
    <Choice
      legend="Where was it taken?"
      name={name}
      choices={PLACES.map(({ place: value, label }) => ({ value, label }))}
      value={place}
      onChoose={onChoose}
    />
  )
}

/** Empty or unfinished input is null, never zero. */
export function parseCelsius(text: string): number | null {
  const value = Number.parseFloat(text.replace(',', '.').replace('−', '-'))
  return text.trim() !== '' && Number.isFinite(value) && Math.abs(value) < 100 ? value : null
}

function readingEffect(
  appliance: Appliance,
  celsius: number | null,
  place: ReadingPlace | null,
  lightOff: boolean,
): string {
  if (celsius === null) return 'A reading replaces the estimate at once.'
  if (lightOff && celsius > COLD_CELSIUS) return 'Above 4 °C in the dark: time left gets shorter.'
  if (lightOff) return 'Saved and shown. Nothing clears until the light is back.'
  if (appliance === 'freezer') return 'Saved and shown. The check on the freezer is what clears it.'
  if (place === 'air') return 'An air reading is shown. It clears nothing.'
  return celsius <= COLD_CELSIUS ? 'This clears the fridge’s used time.' : 'Saved and shown.'
}

export function ReadingForm({ onClose }: { onClose: () => void }) {
  const { session } = useView()
  const [appliance, setAppliance] = useState<Appliance>('fridge')
  const [text, setText] = useState('')
  const [place, setPlace] = useState<ReadingPlace | null>(null)
  const celsius = parseCelsius(text)
  const takenIn = appliance === 'freezer' ? 'food' : place

  const save = (event: Event) => {
    event.preventDefault()
    if (celsius === null || takenIn === null) return
    const reading = {
      id: crypto.randomUUID(),
      at: session.now(),
      appliance,
      celsius,
      place: takenIn,
    }
    session.update((saved) => readingAdded(saved, reading))
    onClose()
  }

  return (
    <Dialog title="Add a reading" onClose={onClose}>
      <form class="stack" onSubmit={save}>
        <Choice
          legend="Which one?"
          name="appliance"
          choices={[
            { value: 'fridge', label: 'Fridge' },
            { value: 'freezer', label: 'Freezer' },
          ]}
          value={appliance}
          onChoose={setAppliance}
        />
        <label class="field">
          <span>Temperature, °C</span>
          <input
            type="text"
            inputMode="text"
            autocomplete="off"
            placeholder={appliance === 'fridge' ? '3.5' : '-12'}
            value={text}
            onInput={(event) => setText(event.currentTarget.value)}
          />
        </label>
        {appliance === 'fridge' && (
          <PlaceChoice name="reading-place" place={place} onChoose={setPlace} />
        )}
        <p class="note">{readingEffect(appliance, celsius, place, session.openCut !== null)}</p>
        <button type="submit" class="primary" disabled={celsius === null || takenIn === null}>
          Save reading
        </button>
      </form>
    </Dialog>
  )
}
