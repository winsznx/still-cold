import { createContext } from 'preact'
import { useContext, useEffect, useReducer } from 'preact/hooks'
import { type DecisionRecord, decide } from '../decision/record.ts'
import type { Demo } from '../demo/demo.ts'
import type { LogEntry } from '../engine/index.ts'
import { logEntryFor } from '../engine/index.ts'
import type { Session } from '../session/session.ts'
import { estimateFreezer, type FreezerEstimate } from '../thaw/estimate.ts'

export interface View {
  session: Session
  demo: Demo | null
  now: number
  record: DecisionRecord
  estimate: FreezerEstimate
  log: LogEntry[]
  go(route: string): void
  href(route: string): string
}

export const ViewContext = createContext<View | null>(null)

export function useView(): View {
  const view = useContext(ViewContext)
  if (!view) throw new Error('useView needs a ViewContext')
  return view
}

const TICK_MS = 1_000
const FAST_TICK_MS = 100

/** Re-renders when the session changes and on every tick of its clock. */
export function useTicking(session: Session, fast: boolean): void {
  const [, render] = useReducer((n: number) => n + 1, 0)
  useEffect(() => session.subscribe(() => render(undefined)), [session])
  useEffect(() => {
    const timer = setInterval(() => render(undefined), fast ? FAST_TICK_MS : TICK_MS)
    return () => clearInterval(timer)
  }, [fast])
}

/** Entries as they stand now, newest first. A cut in progress comes first. */
function liveLog(session: Session, now: number): LogEntry[] {
  const { world, log } = session.saved
  const entries = log.map((entry) => {
    const cut = world.cuts.find((candidate) => candidate.id === entry.id)
    return entry.closedAt === null && cut ? logEntryFor(cut, world, now, false) : entry
  })
  const open = session.openCut
  const running = open ? [logEntryFor(open, world, now, false)] : []
  return [...running, ...entries.filter((e) => e.id !== open?.id).sort((a, b) => b.start - a.start)]
}

export function buildView(session: Session, demo: Demo | null, go: (route: string) => void): View {
  const now = session.now()
  const log = liveLog(session, now)
  const base = demo ? '/demo' : ''
  return {
    session,
    demo,
    now,
    log,
    record: decide(session.saved.world, now, log.find((entry) => entry.closedAt !== null) ?? null),
    estimate: estimateFreezer(session.saved.world, session.saved.settings.roomCelsius, now),
    go: (route) => go(`${base}${route}`),
    href: (route) => `#${base}${route}`,
  }
}
