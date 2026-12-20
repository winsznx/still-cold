import {
  type Appliance,
  answerSilence,
  applyFreezerOutcomes,
  type Cut,
  type CutSource,
  clearFridge,
  earnsEntry,
  endOpenCut,
  type FeelAnswer,
  type Fill,
  freezerOutcomes,
  type Item,
  logEntryFor,
  openCutOf,
  type Reading,
  type ReadingPlace,
  recordCut,
  setUncertainEnd,
  shiftForClockStep,
  type World,
} from '../engine/index.ts'
import type { Saved } from './saved.ts'

const withWorld = (saved: Saved, world: World): Saved => ({ ...saved, world })
const withCuts = (saved: Saved, cuts: Cut[]): Saved => withWorld(saved, { ...saved.world, cuts })

/** Outcomes close when the check is confirmed or the next cut starts, whichever is first. */
function closeOpenEntries(saved: Saved, at: number): Saved {
  const log = saved.log.map((entry) => {
    const cut = saved.world.cuts.find((candidate) => candidate.id === entry.id)
    return entry.closedAt === null && cut ? logEntryFor(cut, saved.world, at, true) : entry
  })
  return { ...saved, log, settings: { ...saved.settings, pendingCheck: null } }
}

function openEntry(saved: Saved, cutId: string, now: number, isDemo: boolean): Saved {
  const cut = saved.world.cuts.find((candidate) => candidate.id === cutId)
  if (!cut || !earnsEntry(cut, isDemo)) return saved
  const entry = logEntryFor(cut, saved.world, now, false)
  return {
    ...saved,
    log: [...saved.log.filter((existing) => existing.id !== cut.id), entry],
    settings: { ...saved.settings, pendingCheck: cut.id },
  }
}

export function lightGone(saved: Saved, cut: { id: string; at: number; source: CutSource }): Saved {
  const started = openCutOf(saved.world.cuts) ? saved : closeOpenEntries(saved, cut.at)
  return withCuts(
    started,
    recordCut(started.world.cuts, { id: cut.id, start: cut.at, source: cut.source }),
  )
}

export function lightBack(
  saved: Saved,
  end: { at: number; lastBeatBefore?: number },
  isDemo: boolean,
): Saved {
  const open = openCutOf(saved.world.cuts)
  if (!open) return saved
  return openEntry(withCuts(saved, endOpenCut(saved.world.cuts, end)), open.id, end.at, isDemo)
}

export function silenceFound(saved: Saved, gap: { id: string; from: number; to: number }): Saved {
  return withCuts(
    saved,
    recordCut(saved.world.cuts, {
      id: gap.id,
      start: gap.from,
      end: gap.to,
      source: 'gap',
      confirmed: false,
    }),
  )
}

export function silenceAnswered(saved: Saved, id: string, wasOut: boolean, now: number): Saved {
  const next = withCuts(saved, answerSilence(saved.world.cuts, id, wasOut))
  return wasOut && !openCutOf(next.world.cuts) ? openEntry(next, id, now, false) : next
}

export function uncertainEndSet(saved: Saved, id: string, at: number, now: number): Saved {
  const next = withCuts(saved, setUncertainEnd(saved.world.cuts, id, at))
  const entry = next.log.find((existing) => existing.id === id)
  return entry?.closedAt === null ? openEntry(next, id, now, false) : next
}

export function clockSteppedBack(saved: Saved, stepMs: number): Saved {
  return withWorld(saved, shiftForClockStep(saved.world, stepMs))
}

export function clockFlagSeen(saved: Saved): Saved {
  return withCuts(
    saved,
    saved.world.cuts.map((cut) => ({ ...cut, clockSteppedBackMs: 0 })),
  )
}

export interface NewReading {
  id: string
  at: number
  appliance: Appliance
  celsius: number
  place: ReadingPlace
}

export function readingAdded(saved: Saved, taken: NewReading): Saved {
  const reading: Reading = { ...taken, lightOn: openCutOf(saved.world.cuts) === null }
  const world = { ...saved.world, readings: [...saved.world.readings, reading] }
  const cleared = clearFridge(world, reading)
  if (cleared === world) return withWorld(saved, world)
  const clearedItemIds = cleared.items
    .filter((item) => item.clearedAt === reading.at)
    .map((item) => item.id)
  return {
    ...saved,
    world: cleared,
    checks: [
      ...saved.checks,
      {
        id: reading.id,
        at: reading.at,
        appliance: 'fridge',
        feel: null,
        readingId: reading.id,
        clearedItemIds,
      },
    ],
  }
}

export interface CheckAnswers {
  id: string
  at: number
  feel: FeelAnswer
  fridge: { celsius: number; place: ReadingPlace } | null
  freezerCelsius: number | null
}

const fridgeReadingId = (answers: CheckAnswers) => `${answers.id}-fridge`
const freezerReadingId = (answers: CheckAnswers) => `${answers.id}-freezer`

/** The world with the check's readings recorded, before any freezer outcome is applied. */
export function withCheckReadings(saved: Saved, answers: CheckAnswers): Saved {
  let next = saved
  if (answers.fridge) {
    next = readingAdded(next, {
      id: fridgeReadingId(answers),
      at: answers.at,
      appliance: 'fridge',
      ...answers.fridge,
    })
  }
  if (answers.freezerCelsius !== null) {
    next = readingAdded(next, {
      id: freezerReadingId(answers),
      at: answers.at,
      appliance: 'freezer',
      celsius: answers.freezerCelsius,
      place: 'food',
    })
  }
  return next
}

export function outcomesOfCheck(saved: Saved, answers: CheckAnswers) {
  const reading =
    saved.world.readings.find((taken) => taken.id === freezerReadingId(answers)) ?? null
  return freezerOutcomes(saved.world, answers.feel, reading, answers.at)
}

export function checkConfirmed(saved: Saved, answers: CheckAnswers): Saved {
  if (openCutOf(saved.world.cuts)) return saved
  const read = withCheckReadings(saved, answers)
  const world = applyFreezerOutcomes(read.world, outcomesOfCheck(read, answers), answers.at)
  const clearedItemIds = world.items
    .filter((item) => item.appliance === 'freezer' && item.clearedAt === answers.at)
    .map((item) => item.id)
  const checked: Saved = {
    ...read,
    world,
    checks: [
      ...read.checks,
      {
        id: answers.id,
        at: answers.at,
        appliance: 'freezer',
        feel: answers.feel,
        readingId: answers.freezerCelsius === null ? null : freezerReadingId(answers),
        clearedItemIds,
      },
    ],
  }
  return closeOpenEntries(checked, answers.at)
}

export function itemAdded(saved: Saved, item: Item): Saved {
  return withWorld(saved, { ...saved.world, items: [...saved.world.items, item] })
}

export function itemChanged(
  saved: Saved,
  id: string,
  change: Partial<Pick<Item, 'kg' | 'naira'>>,
): Saved {
  return withWorld(saved, {
    ...saved.world,
    items: saved.world.items.map((item) => (item.id === id ? { ...item, ...change } : item)),
  })
}

export function itemRemoved(saved: Saved, id: string): Saved {
  return withWorld(saved, {
    ...saved.world,
    items: saved.world.items.filter((item) => item.id !== id),
  })
}

export function fillChosen(saved: Saved, change: { id: string; at: number; fill: Fill }): Saved {
  return withWorld(saved, { ...saved.world, fills: [...saved.world.fills, change] })
}
