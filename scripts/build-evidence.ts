/** Rebuilds evidence/detection-trials.json and evidence/summary.json from the raw files. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Trial } from '../src/detection/trials.ts'
import { summarise } from '../src/evidence/summary.ts'

const folder = fileURLToPath(new URL('../evidence/', import.meta.url))
const read = (name: string) => JSON.parse(readFileSync(folder + name, 'utf8'))
const save = (name: string, value: unknown) =>
  writeFileSync(folder + name, `${JSON.stringify(value, null, 2)}\n`)

const rawLogs = readdirSync(`${folder}raw`).filter((name) => name.endsWith('.json'))
const trials: Trial[] = rawLogs.flatMap((name) => read(`raw/${name}`).trials ?? [])

save('detection-trials.json', { ...read('detection-trials.json'), trials })
const summary = summarise({
  trials,
  tests: read('published-tests.json').tests,
  realCuts: read('real-cuts.json').cuts,
  outsideRun: read('outside-run.json').run,
})
save('summary.json', summary)
console.log(
  `Evidence rebuilt: ${trials.length} trials from ${rawLogs.length} logs, ${summary.realCuts} real cuts.`,
)
