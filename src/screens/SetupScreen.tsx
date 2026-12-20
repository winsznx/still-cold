import { useState } from 'preact/hooks'
import { CLASS_CHOICES, PRESETS, type Preset, STARTER_SETS } from '../content/presets.ts'
import {
  type Appliance,
  amountOf,
  type Fill,
  fillAt,
  type Item,
  type ItemClass,
  isKeepClass,
} from '../engine/index.ts'
import { kg, naira } from '../format.ts'
import { fillChosen, itemAdded, itemChanged, itemRemoved } from '../session/transitions.ts'
import { useView } from './context.ts'

const TITLES: Record<Appliance, string> = { freezer: 'Freezer', fridge: 'Fridge' }

function itemFrom(preset: Preset, addedAt: number): Item {
  return {
    id: crypto.randomUUID(),
    appliance: preset.appliance,
    name: preset.name,
    cls: preset.cls,
    action: preset.action,
    kg: preset.kg ?? 0,
    naira: null,
    addedAt,
    clearedAt: null,
    useBy: null,
    settledAs: null,
    settledAt: null,
  }
}

const positive = (text: string) => {
  const value = Number.parseFloat(text.replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : null
}

function AddedItem({ item, readOnly }: { item: Item; readOnly: boolean }) {
  const { session } = useView()
  const change = (edit: Parameters<typeof itemChanged>[2]) =>
    session.update((saved) => itemChanged(saved, item.id, edit))
  if (readOnly) {
    return (
      <li class="added">
        <span>{item.name}</span>
        <span class="num">{kg(item.kg)}</span>
        {item.naira !== null && <span class="num">{naira(item.naira)}</span>}
      </li>
    )
  }
  return (
    <li class="added">
      <span class="added-name">{item.name}</span>
      <label class="unit">
        <input
          type="text"
          inputMode="decimal"
          aria-label={`${item.name}, weight in kg`}
          placeholder="Type it"
          defaultValue={item.kg > 0 ? String(item.kg) : ''}
          onChange={(event) => change({ kg: positive(event.currentTarget.value) ?? 0 })}
        />
        <span>kg</span>
      </label>
      <label class="unit">
        <span>₦</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${item.name}, value in naira, optional`}
          placeholder="optional"
          defaultValue={item.naira === null ? '' : String(item.naira)}
          onChange={(event) =>
            change({ naira: positive(event.currentTarget.value.replace(/,/g, '')) })
          }
        />
      </label>
      <button
        type="button"
        class="plain"
        aria-label={`Take out ${item.name}`}
        onClick={() => session.update((saved) => itemRemoved(saved, item.id))}
      >
        Take out
      </button>
    </li>
  )
}

function CustomItem({ appliance, onAdd }: { appliance: Appliance; onAdd: (p: Preset) => void }) {
  const choices = CLASS_CHOICES.filter(
    ({ cls }) => cls.startsWith('F') === (appliance === 'fridge'),
  )
  return (
    <details class="custom">
      <summary>Something else</summary>
      <form
        class="stack"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const data = new FormData(form)
          const name = String(data.get('name')).trim()
          const weight = positive(String(data.get('kg')))
          const cls = choices.find((choice) => choice.cls === data.get('cls'))?.cls as ItemClass
          if (!name || weight === null || !cls) return
          onAdd({ appliance, name, cls, kg: weight, action: cls === 'Z-ICE' ? 'eat' : 'use' })
          form.reset()
        }}
      >
        <label class="field">
          <span>Name</span>
          <input name="name" required autocomplete="off" />
        </label>
        <label class="field">
          <span>Which row of the chart fits it?</span>
          <select name="cls">
            {choices.map(({ cls, label }) => (
              <option key={cls} value={cls}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label class="field">
          <span>Weight, kg</span>
          <input name="kg" inputMode="decimal" required autocomplete="off" />
        </label>
        <button type="submit">Add it</button>
      </form>
    </details>
  )
}

function ApplianceBlock({ appliance, items }: { appliance: Appliance; items: Item[] }) {
  const { session, now } = useView()
  const readOnly = session.isDemo
  const fill = fillAt(session.saved.world.fills, now)
  const add = (preset: Preset) =>
    session.update((saved) => itemAdded(saved, itemFrom(preset, session.now())))
  const choose = (next: Fill) => {
    if (next === fill && session.saved.world.fills.length > 0) return
    const change = { id: crypto.randomUUID(), at: session.now(), fill: next }
    session.update((saved) => fillChosen(saved, change))
  }
  return (
    <section class="appliance">
      <h2>{TITLES[appliance]}</h2>
      {appliance === 'freezer' && (
        <fieldset class="choice two" disabled={readOnly}>
          <legend>How full is it?</legend>
          {(['full', 'half'] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="fill"
                checked={fill === value}
                onChange={() => choose(value)}
              />
              <span>{value === 'full' ? 'Full' : 'Half-full'}</span>
            </label>
          ))}
        </fieldset>
      )}
      {items.length > 0 && (
        <ul class="added-list">
          {items.map((item) => (
            <AddedItem key={item.id} item={item} readOnly={readOnly} />
          ))}
        </ul>
      )}
      {!readOnly && (
        <>
          <ul class="presets">
            {PRESETS.filter((preset) => preset.appliance === appliance).map((preset) => (
              <li key={preset.name}>
                <button type="button" onClick={() => add(preset)}>
                  <span>{preset.name}</span>
                  <span class="num">{preset.kg === null ? 'type kg' : kg(preset.kg)}</span>
                  <span class="add">Add</span>
                </button>
              </li>
            ))}
          </ul>
          <CustomItem appliance={appliance} onAdd={add} />
        </>
      )}
    </section>
  )
}

export function SetupScreen() {
  const { session, go } = useView()
  const { world, settings } = session.saved
  const [room, setRoom] = useState(String(settings.roomCelsius))
  const present = world.items.filter((item) => item.settledAs === null)
  const total = amountOf(present.filter((item) => !isKeepClass(item.cls)))
  const start = () => {
    session.updateSettings({ setupDone: true })
    void session.watch()
    go('')
  }
  return (
    <main class="screen setup">
      <header>
        <h1 class="headline" data-testid="headline">
          {kg(total.kg)} to save.
        </h1>
        <p class="subline">
          {present.length === 0
            ? 'Add what is in the freezer.'
            : 'Tell it what is in the freezer and the fridge.'}
        </p>
        {present.length === 0 && (
          <div class="buttons">
            {STARTER_SETS.map((set) => (
              <button
                key={set.name}
                type="button"
                onClick={() =>
                  session.update((saved) =>
                    set.items.reduce(
                      (next, preset) => itemAdded(next, itemFrom(preset, session.now())),
                      saved,
                    ),
                  )
                }
              >
                {set.name}
              </button>
            ))}
          </div>
        )}
      </header>
      {(['freezer', 'fridge'] as const).map((appliance) => (
        <ApplianceBlock
          key={appliance}
          appliance={appliance}
          items={present.filter((item) => item.appliance === appliance)}
        />
      ))}
      <aside class="setup-foot">
        <p class="totals num">
          At stake: {kg(total.kg)}
          {total.naira > 0 && ` · ${naira(total.naira)}`}
        </p>
        {!session.isDemo && (
          <button type="button" class="primary" onClick={start}>
            {settings.setupDone ? 'Done' : 'Start watching'}
          </button>
        )}
      </aside>
      <section class="setup-notes">
        <label class="field">
          <span>Room temperature, °C</span>
          <input
            type="text"
            inputMode="decimal"
            value={room}
            disabled={session.isDemo}
            onInput={(event) => setRoom(event.currentTarget.value)}
            onChange={(event) => {
              const value = positive(event.currentTarget.value)
              if (value !== null && value <= 60) session.updateSettings({ roomCelsius: value })
              else setRoom(String(settings.roomCelsius))
            }}
          />
        </label>
        <p>Leave this device on a wall charger, on the same line as the freezer.</p>
        <p>A food thermometer sharpens it. Without one it counts every hour the light is off.</p>
      </section>
    </main>
  )
}
