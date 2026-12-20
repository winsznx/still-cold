import { useState } from 'preact/hooks'
import type { DecisionRow } from '../decision/record.ts'
import { type Settlement, settle } from '../engine/index.ts'
import { dayTime, duration, kg, naira } from '../format.ts'
import { useView } from './context.ts'
import { Dialog } from './Dialog.tsx'

type UserSettlement = Exclude<Settlement, 'used-late'>

const IN_TIME: { as: UserSettlement; label: string }[] = [
  { as: 'used', label: 'Cooked or used' },
  { as: 'sold', label: 'Sold or moved' },
  { as: 'binned', label: 'Binned' },
]
const AFTER_TIME: { as: UserSettlement; label: string }[] = [
  { as: 'used', label: 'Used after its time' },
  { as: 'binned', label: 'Binned' },
]

const ACTION_WORDS = { cook: 'Cook', eat: 'Eat', use: 'Use', sell: 'Sell' }

export function useSettle() {
  const { session } = useView()
  return (itemId: string, as: UserSettlement) =>
    session.update((saved) => ({
      ...saved,
      world: settle(saved.world, itemId, as, session.now()),
    }))
}

function RowActions({ row, onDone }: { row: DecisionRow; onDone?: () => void }) {
  const settleItem = useSettle()
  return (
    <div class="row-actions">
      {(row.status === 'past' ? AFTER_TIME : IN_TIME).map(({ as, label }) => (
        <button
          key={as}
          type="button"
          onClick={() => {
            settleItem(row.itemId, as)
            onDone?.()
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function deadlineText(row: DecisionRow, now: number): string {
  if (row.status === 'past') return 'Past its time'
  if (row.deadline !== null) return `by ${dayTime(row.deadline, now)}`
  return row.status === 'cold' ? 'cold' : `${duration(row.left)} of darkness left`
}

function tone(row: DecisionRow): 'past' | 'near' | 'plain' {
  if (row.status === 'past') return 'past'
  return row.status === 'near' || row.status === 'use-now' ? 'near' : 'plain'
}

interface CookListProps {
  rows: DecisionRow[]
  ranked?: boolean
  withActions?: boolean
}

export function CookList({ rows, ranked = true, withActions = true }: CookListProps) {
  const { now, estimate } = useView()
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows.find((row) => row.itemId === openId)
  return (
    <>
      <ol class="cook-list">
        {rows.map((row, index) => (
          <li key={row.itemId} class="cook-row" data-tone={tone(row)} data-testid="cook-row">
            <span class="rank num">{ranked ? index + 1 : ''}</span>
            <span class="what">
              <strong>{row.name}</strong>
              <span class="where">
                {row.status === 'past' ? '' : `${ACTION_WORDS[row.action]}, from the `}
                {row.status === 'past' ? `From the ${row.appliance}` : row.appliance}
              </span>
              {row.appliance === 'freezer' && estimate.kind === 'soft' && (
                <span class="softening">Freezer is softening (estimate)</span>
              )}
            </span>
            <span class="when num">{deadlineText(row, now)}</span>
            <span class="amount num">
              {kg(row.kg)}
              {row.naira !== null && <span class="naira">{naira(row.naira)}</span>}
            </span>
            {withActions && (
              <>
                <button
                  type="button"
                  class="row-open"
                  aria-label={`What happened to ${row.name}?`}
                  onClick={() => setOpenId(row.itemId)}
                />
                <RowActions row={row} />
              </>
            )}
          </li>
        ))}
      </ol>
      {open && (
        <Dialog title={`${open.name}, ${kg(open.kg)}`} onClose={() => setOpenId(null)}>
          <RowActions row={open} onDone={() => setOpenId(null)} />
        </Dialog>
      )}
    </>
  )
}
