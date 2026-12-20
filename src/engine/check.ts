import { isPast } from './counting.ts'
import { COLD_CELSIUS, FROZEN_CELSIUS, isKeepClass, WARM_ALLOWANCE } from './limits.ts'
import { openCutOf } from './timeline.ts'
import type { FeelAnswer, Item, ItemClass, Reading, World } from './types.ts'

export type Outcome =
  'keep' | 'refreeze-or-cook' | 'refreeze' | 'use-now' | 'bin' | 'past' | 'carried'

export interface ItemOutcome {
  itemId: string
  outcome: Outcome
  useBy: number | null
  rule: string
}

const RULES = {
  fridgeCold: 'Food at 4 °C or below keeps.',
  fridgeNoReading: 'No cold food reading, so the time used is carried.',
  fridgeKeep: 'On the chart’s keep list.',
  hard: 'Still frozen hard, so it keeps.',
  soft: 'Ice crystals, or fridge-cold: refreeze or cook.',
  iceCream: 'The chart bins ice cream once it is soft.',
  softKeep: 'The chart refreezes this either way.',
  thawedRecent: 'It was 4 °C or below within the chart’s time. Use it before then.',
  thawed: 'Thawed, with no cold reading inside the chart’s time.',
  past: 'Its time ran out before this check.',
} as const

/** A fridge reading speaks for the food only when it was taken in the food or in a glass of water. */
export function isFoodReading(reading: Reading): boolean {
  return reading.place !== 'air'
}

/** A reading outranks an answer. */
export function settledFeel(answer: FeelAnswer, celsius: number | null): FeelAnswer {
  if (celsius === null) return answer
  if (celsius > COLD_CELSIUS) return 'thawed'
  if (celsius > FROZEN_CELSIUS) return 'soft'
  return answer === 'thawed' ? 'soft' : answer
}

function canClear(item: Item, world: World, now: number): boolean {
  return item.settledAs === null && item.useBy === null && !isPast(item, world, now)
}

/** Clears what a fridge reading may clear. Nothing clears in the dark, and an air reading never clears. */
export function clearFridge(world: World, reading: Reading): World {
  const clears =
    openCutOf(world.cuts) === null &&
    reading.appliance === 'fridge' &&
    isFoodReading(reading) &&
    reading.celsius <= COLD_CELSIUS
  if (!clears) return world
  return {
    ...world,
    items: world.items.map((item) =>
      item.appliance === 'fridge' && canClear(item, world, reading.at)
        ? { ...item, clearedAt: reading.at }
        : item,
    ),
  }
}

function lastColdFreezerReading(world: World, now: number): Reading | null {
  const cold = world.readings.filter(
    (reading) =>
      reading.appliance === 'freezer' && reading.celsius <= COLD_CELSIUS && reading.at <= now,
  )
  return cold.sort((a, b) => a.at - b.at).at(-1) ?? null
}

function thawedOutcome(item: Item, cold: Reading | null, now: number): ItemOutcome {
  const useBy = cold === null ? null : cold.at + WARM_ALLOWANCE[item.cls]
  if (useBy !== null && now < useBy) {
    return { itemId: item.id, outcome: 'use-now', useBy, rule: RULES.thawedRecent }
  }
  return { itemId: item.id, outcome: 'past', useBy: now, rule: RULES.thawed }
}

export function freezerOutcomes(
  world: World,
  answer: FeelAnswer,
  reading: Reading | null,
  now: number,
): ItemOutcome[] {
  const feel = settledFeel(answer, reading?.celsius ?? null)
  const cold = lastColdFreezerReading(world, now)
  const outcomeFor = (item: Item): ItemOutcome => {
    const plain = (outcome: Outcome, rule: string): ItemOutcome => ({
      itemId: item.id,
      outcome,
      useBy: null,
      rule,
    })
    if (isPast(item, world, now)) return plain('past', RULES.past)
    if (item.useBy !== null) {
      return { itemId: item.id, outcome: 'use-now', useBy: item.useBy, rule: RULES.thawedRecent }
    }
    if (feel === 'hard') return plain('keep', RULES.hard)
    const byClass: Partial<Record<ItemClass, ItemOutcome>> = {
      'Z-ICE': plain('bin', RULES.iceCream),
      'Z-KEEP': plain('refreeze', RULES.softKeep),
    }
    const fixed = byClass[item.cls]
    if (fixed) return fixed
    return feel === 'soft' ? plain('refreeze-or-cook', RULES.soft) : thawedOutcome(item, cold, now)
  }
  return world.items
    .filter((item) => item.appliance === 'freezer' && item.settledAs === null)
    .map(outcomeFor)
}

export function fridgeOutcomes(world: World, reading: Reading | null, now: number): ItemOutcome[] {
  const cold = reading !== null && isFoodReading(reading) && reading.celsius <= COLD_CELSIUS
  return world.items
    .filter((item) => item.appliance === 'fridge' && item.settledAs === null)
    .map((item) => {
      const made = (outcome: Outcome, rule: string) => ({
        itemId: item.id,
        outcome,
        useBy: null,
        rule,
      })
      if (isKeepClass(item.cls)) return made('keep', RULES.fridgeKeep)
      if (isPast(item, world, now)) return made('past', RULES.past)
      return cold ? made('keep', RULES.fridgeCold) : made('carried', RULES.fridgeNoReading)
    })
}

/** Applies freezer outcomes. Called only with the light on; in the dark it changes nothing. */
export function applyFreezerOutcomes(world: World, outcomes: ItemOutcome[], now: number): World {
  if (openCutOf(world.cuts) !== null) return world
  const byItem = new Map(outcomes.map((outcome) => [outcome.itemId, outcome]))
  return {
    ...world,
    items: world.items.map((item) => {
      const decided = byItem.get(item.id)
      if (!decided || isKeepClass(item.cls) || item.settledAs !== null) return item
      if (isPast(item, world, now)) return item
      if (decided.outcome === 'bin') return { ...item, settledAs: 'binned', settledAt: now }
      if (decided.outcome === 'use-now' || decided.outcome === 'past') {
        return { ...item, useBy: decided.useBy }
      }
      return canClear(item, world, now) ? { ...item, clearedAt: now } : item
    }),
  }
}
