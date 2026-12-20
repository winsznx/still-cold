import type { DecisionRecord, DecisionRow, SettledRow } from '../decision/record.ts'
import { type Action, MINUTE } from '../engine/index.ts'
import { clockTime, dayTime, duration } from '../format.ts'

export type MessageKind = 'plan' | 'last-hour' | 'light-back'

const NAMED = 3
const LAST_HOUR = 60 * MINUTE
const DONE: Record<Action, string> = { cook: 'cooked', eat: 'eaten', use: 'used', sell: 'sold' }

type Named = Pick<DecisionRow, 'name'>

const the = ({ name }: Named) => `the ${name.charAt(0).toLowerCase()}${name.slice(1)}`
const isPlural = ({ name }: Named) => /[^s]s$/.test(name)

function join(parts: string[]): string {
  if (parts.length < 2) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

function list(rows: Named[]): string {
  const names = rows.slice(0, NAMED).map(the)
  return rows.length > NAMED ? `${names.join(', ')} and ${rows.length - NAMED} more` : join(names)
}

function sentence(rows: Named[], singular: string, plural: string): string {
  const [first] = rows
  if (!first) return ''
  const subject = list(rows)
  const verb = rows.length > 1 || isPlural(first) ? plural : singular
  return `${subject.charAt(0).toUpperCase()}${subject.slice(1)} ${verb}.`
}

/** "cook the fish and the minced meat", or "cook the fish, eat the stew and use the milk". */
function instructions(rows: DecisionRow[]): string {
  const actions = [...new Set(rows.map((row) => row.action))]
  if (rows.length > NAMED) return `${actions.length === 1 ? actions[0] : 'use'} ${list(rows)}`
  return join(actions.map((action) => `${action} ${list(rows.filter((r) => r.action === action))}`))
}

function before(rows: DecisionRow[], now: number): string {
  const earliest = Math.min(...rows.flatMap((row) => (row.deadline === null ? [] : [row.deadline])))
  return Number.isFinite(earliest) ? ` before ${dayTime(earliest, now)}` : ''
}

function plan(record: DecisionRecord, softening: boolean): string {
  const { openCut, firstGroup, rows, madeAt } = record
  const later = rows.filter((row) => !firstGroup.includes(row))
  const laterFridge = later.filter((row) => row.appliance === 'fridge')
  const laterFreezer = later.filter((row) => row.appliance === 'freezer')
  const lines: string[] = []
  if (openCut) lines.push(`Light went at ${dayTime(openCut.start, madeAt)}.`)
  if (firstGroup.length > 0) {
    lines.push(`Please ${instructions(firstGroup)}${before(firstGroup, madeAt)}.`)
  }
  if (laterFridge.length > 0) {
    lines.push(`Then ${instructions(laterFridge)}${before(laterFridge, madeAt)}.`)
  }
  if (laterFreezer.length > 0) {
    const till = before(laterFreezer, madeAt).replace(' before ', ' till ')
    lines.push(
      sentence(laterFreezer, `in the freezer is fine${till}`, `in the freezer are fine${till}`),
    )
  }
  if (softening) lines.push('The freezer is starting to soften, so cook from it next.')
  if (openCut) lines.push('Keep the freezer shut.')
  return lines.join(' ')
}

function lastHour(record: DecisionRecord): string {
  const rows = record.rows.filter((row) => row.left <= LAST_HOUR)
  const due = Math.min(...rows.map((row) => row.deadline ?? Number.POSITIVE_INFINITY))
  const pronoun = rows.length > 1 || rows.some(isPlural) ? 'them' : 'it'
  const minutes = Math.ceil((due - record.madeAt) / MINUTE)
  const remaining = minutes === 60 ? 'One hour' : `${minutes} minutes`
  const actions = new Set(rows.map((row) => row.action))
  const verb = actions.size === 1 ? [...actions][0] : 'use'
  return `${remaining} left for ${list(rows)}. Please ${verb} ${pronoun} before ${clockTime(due)}.`
}

const inAppliance = (rows: SettledRow[], appliance: SettledRow['appliance']) =>
  rows.filter((row) => row.appliance === appliance)

function lightBack(record: DecisionRecord): string {
  const back = record.lightBack
  if (!back) return ''
  const stays = (appliance: SettledRow['appliance']) =>
    sentence(
      inAppliance(back.kept, appliance),
      `stays in the ${appliance}`,
      `stay in the ${appliance}`,
    )
  const done = (Object.keys(DONE) as Action[]).map((action) =>
    sentence(
      back.used.filter((row) => row.action === action),
      `is ${DONE[action]}`,
      `are ${DONE[action]}`,
    ),
  )
  return [
    `Light is back after ${duration(back.lasted)}.`,
    stays('freezer'),
    stays('fridge'),
    ...done,
    sentence(
      inAppliance(back.binned, 'freezer'),
      'went soft and is binned',
      'went soft and are binned',
    ),
    sentence(inAppliance(back.binned, 'fridge'), 'is binned', 'are binned'),
    sentence(back.undecided, 'is past its time', 'are past their time'),
  ]
    .filter(Boolean)
    .join(' ')
}

/** Which message fits this moment. Null when there is nothing to send. */
export function messageKind(record: DecisionRecord): MessageKind | null {
  if (record.openCut && record.rows.length > 0) {
    return record.rows.some((row) => row.left <= LAST_HOUR) ? 'last-hour' : 'plan'
  }
  if (record.lightBack) return 'light-back'
  return record.rows.some((row) => row.status === 'use-now') ? 'plan' : null
}

export function draftMessage(
  record: DecisionRecord,
  kind: MessageKind,
  options: { demo: boolean; softening?: boolean },
): string {
  const text = {
    plan: () => plan(record, options.softening ?? false),
    'last-hour': () => lastHour(record),
    'light-back': () => lightBack(record),
  }[kind]()
  return options.demo ? `[DEMO] ${text}` : text
}

export interface Offer {
  id: string
  kind: MessageKind
}

/** Each message is offered once per cut: at the start, at the soft point, and in the last hour. */
export function nextOffer(
  record: DecisionRecord,
  softening: boolean,
  alreadyOffered: ReadonlySet<string>,
): Offer | null {
  const offer = (moment: string, kind: MessageKind, cutId: string): Offer | null => {
    const id = `${cutId}:${moment}`
    return alreadyOffered.has(id) ? null : { id, kind }
  }
  const cut = record.openCut
  if (!cut?.confirmed || record.rows.length === 0) return null
  if (record.rows.some((row) => row.left <= LAST_HOUR)) {
    const last = offer('last-hour', 'last-hour', cut.id)
    if (last) return last
  }
  if (softening) {
    const soft = offer('soft', 'plan', cut.id)
    if (soft) return soft
  }
  return offer('start', 'plan', cut.id)
}
