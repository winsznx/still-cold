import { kg } from '../format.ts'
import { CookList } from './CookList.tsx'
import { useView, type View } from './context.ts'

export function cookHeadline({ record, session }: View): string {
  const { rows, past, firstGroup, firstGroupTotal, openCut, saveable } = record
  if (rows.length === 0 && past.length === 0) {
    const settled = session.saved.world.items.filter((item) => item.settledAs !== null)
    const settledKg = settled.reduce((sum, item) => sum + item.kg, 0)
    return settledKg > 0
      ? `All ${kg(settledKg)} dealt with.`
      : 'Nothing needs cooking. 0 kg at stake.'
  }
  if (rows.length === 0) return `${kg(past.reduce((sum, row) => sum + row.kg, 0))} to decide on.`
  const counting = openCut !== null || rows.some((row) => row.status !== 'cold')
  if (!counting) return `Nothing needs cooking. ${kg(saveable.kg)} is cold.`
  const these = firstGroup.length === 1 ? 'this 1' : `these ${firstGroup.length}`
  return `Cook ${these} first and you save ${kg(firstGroupTotal.kg)}.`
}

export function CookScreen() {
  const view = useView()
  const { rows, past, keepers } = view.record
  return (
    <main class="screen">
      <h1 class="headline" data-testid="headline">
        {cookHeadline(view)}
      </h1>
      {rows.length > 0 && <CookList rows={rows} />}
      {past.length > 0 && (
        <section>
          <h2>Past their time</h2>
          <CookList rows={past} ranked={false} />
        </section>
      )}
      {keepers.length > 0 && (
        <details class="keepers">
          <summary>Not at stake: {keepers.length}</summary>
          <ul>
            {keepers.map((row) => (
              <li key={row.itemId}>
                {row.name} <span class="num">{kg(row.kg)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div class="buttons screen-actions">
        <a class="button primary" href={view.href('/message')}>
          Send the plan
        </a>
      </div>
    </main>
  )
}
