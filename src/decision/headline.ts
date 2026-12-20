import type { Cut, Reading } from '../engine/types.ts'
import { celsius, clockTime, duration, items, kg } from '../format.ts'
import type { DecisionRecord } from './record.ts'

export type NowState = 'watching' | 'carried' | 'gone' | 'softening' | 'near' | 'past'

export interface Headline {
  state: NowState
  text: string
}

export function nowHeadline(record: DecisionRecord, softening: boolean): Headline {
  const { openCut, rows, past, saveable } = record
  const near = rows.filter((row) => row.status === 'near' || row.status === 'use-now')
  if (near.length > 0) {
    const nearKg = near.reduce((sum, row) => sum + row.kg, 0)
    return { state: 'near', text: `Cook ${items(near.length)} now and you save ${kg(nearKg)}.` }
  }
  if (past.length > 0) {
    const are = past.length === 1 ? 'is past its time' : 'are past their time'
    return {
      state: 'past',
      text: `${kg(saveable.kg)} saved so far. ${items(past.length)} ${are}. Decide in the list.`,
    }
  }
  const freezer = record.clocks.freezer
  if (openCut && softening && freezer) {
    const freezerKg = rows
      .filter((row) => row.appliance === 'freezer')
      .reduce((sum, row) => sum + row.kg, 0)
    return {
      state: 'softening',
      text: `Plan the freezer: ${kg(freezerKg)} rides on the next ${duration(freezer.left)}.`,
    }
  }
  if (openCut) return { state: 'gone', text: `${kg(saveable.kg)} still saveable.` }
  if (rows.some((row) => row.status === 'carried')) {
    return { state: 'carried', text: `Light is back. ${kg(saveable.kg)} kept.` }
  }
  return { state: 'watching', text: `${kg(saveable.kg)} being kept cold.` }
}

const JUST_NOW_MS = 60_000

export function cutSubline(cut: Cut, now: number): string {
  const elapsed = now - cut.start
  if (elapsed < JUST_NOW_MS) return 'Light went just now.'
  return `Light went at ${clockTime(cut.start)}, ${duration(elapsed)} ago.`
}

/** What has been used while the light is on, and what would clear it. */
export function carriedSubline(record: DecisionRecord): string {
  const parts = (['fridge', 'freezer'] as const).flatMap((appliance) => {
    const clock = record.clocks[appliance]
    const used = clock ? clock.budget - clock.left : 0
    if (!clock || used <= 0) return []
    const clears =
      appliance === 'fridge'
        ? 'A food reading of 4 °C or below clears it.'
        : 'The check on the freezer clears it.'
    return [`${duration(used)} of the ${appliance}’s ${duration(clock.budget)} is used. ${clears}`]
  })
  return parts.join(' ')
}

export function warmSubline(reading: Reading, record: DecisionRecord): string {
  const name = reading.appliance === 'fridge' ? 'Fridge' : 'Freezer'
  const left = record.clocks[reading.appliance]?.left
  const read = `${name} read ${celsius(reading.celsius)} at ${clockTime(reading.at)}.`
  return left === undefined ? read : `${read} Time left is now ${duration(left)}.`
}
