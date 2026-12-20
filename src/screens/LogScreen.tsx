import {
  type Amount,
  addAmounts,
  type CutSource,
  type LogEntry,
  type LoggedOutcome,
  savedOf,
} from '../engine/index.ts'
import { clockTime, duration, kg, naira, shortDate } from '../format.ts'
import { useView } from './context.ts'

const SOURCE_WORDS: Record<CutSource, string> = {
  battery: 'battery signal',
  poll: 'heartbeat',
  gap: 'heartbeat',
  button: 'button',
  simulated: 'SIMULATED',
  replay: 'REPLAY',
}

const COLUMNS: { label: string; of: (entry: LogEntry) => Amount }[] = [
  { label: 'At stake', of: (entry) => entry.atStake },
  { label: 'Used in time', of: (entry) => entry.outcomes.used },
  { label: 'Kept', of: (entry) => entry.outcomes.kept },
  { label: 'Binned', of: (entry) => entry.outcomes.binned },
  { label: 'Used late', of: (entry) => entry.outcomes['used-late'] },
  { label: 'Undecided', of: (entry) => entry.outcomes.undecided },
]

const OUTCOME_WORDS: Record<LoggedOutcome, string> = {
  used: 'used in time',
  kept: 'kept',
  binned: 'binned',
  'used-late': 'used after its time',
  undecided: 'undecided',
}

function AmountCell({ amount }: { amount: Amount }) {
  return (
    <span class="num amount-cell">
      {kg(amount.kg)}
      {amount.naira > 0 && <small>{naira(amount.naira)}</small>}
    </span>
  )
}

function noticedBy(entry: LogEntry): string {
  const demoSource = entry.sources.find((source) => source === 'simulated' || source === 'replay')
  if (demoSource) return SOURCE_WORDS[demoSource]
  return `noticed by ${[...new Set(entry.sources.map((source) => SOURCE_WORDS[source]))].join(', ')}`
}

function exportLog(log: LogEntry[]): void {
  const link = document.createElement('a')
  const file = new Blob([JSON.stringify({ exportedAt: Date.now(), cuts: log }, null, 2)], {
    type: 'application/json',
  })
  link.href = URL.createObjectURL(file)
  link.download = 'still-cold-log.json'
  link.click()
  URL.revokeObjectURL(link.href)
}

export function LogScreen() {
  const { log, session } = useView()
  if (log.length === 0) {
    return (
      <main class="screen">
        <h1 class="headline" data-testid="headline">
          0 kg lost. No cuts yet.
        </h1>
        <p class="subline">When the light goes, the first entry appears here.</p>
      </main>
    )
  }
  const running = session.openCut?.id
  const atStake = addAmounts(log.map((entry) => entry.atStake))
  const saved = addAmounts(log.map(savedOf))
  return (
    <main class="screen log">
      <header class="log-head">
        <h1 class="headline" data-testid="headline">
          Saved {kg(saved.kg)} of {kg(atStake.kg)} at stake
          {saved.naira > 0 && ` · ${naira(saved.naira)}`}.
        </h1>
        {atStake.unpriced > 0 && atStake.naira > 0 && (
          <p class="note">
            Naira counts only the items you gave a value. {atStake.unpriced} have none.
          </p>
        )}
      </header>
      <div class="log-table">
        <div class="log-row log-labels">
          <span>Cut</span>
          {COLUMNS.map(({ label }) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        {log.map((entry) => (
          <details key={entry.id} class="log-entry" data-testid="log-entry">
            <summary class="log-row">
              <span class="cut-name">
                <strong>
                  {shortDate(entry.start)}, {duration(entry.end - entry.start)}
                </strong>
                <small>
                  {entry.id === running
                    ? 'Running now'
                    : `${clockTime(entry.start)} to ${clockTime(entry.end)}`}
                  , {noticedBy(entry)}
                  {entry.endUncertain && ', end time uncertain'}
                </small>
              </span>
              {COLUMNS.map(({ label, of }) => (
                <span key={label} class="log-cell" data-label={label}>
                  <AmountCell amount={of(entry)} />
                </span>
              ))}
            </summary>
            <ul class="log-items">
              {entry.items.map((item) => (
                <li key={item.itemId}>
                  {item.name} <span class="num">{kg(item.kg)}</span>, {OUTCOME_WORDS[item.outcome]}
                </li>
              ))}
            </ul>
          </details>
        ))}
        {log.length > 1 && (
          <div class="log-row log-total">
            <strong>All cuts</strong>
            {COLUMNS.map(({ label, of }) => (
              <span key={label} class="log-cell" data-label={label}>
                <AmountCell amount={addAmounts(log.map(of))} />
              </span>
            ))}
          </div>
        )}
      </div>
      <button type="button" class="quiet" onClick={() => exportLog(log)}>
        Export the log
      </button>
    </main>
  )
}
