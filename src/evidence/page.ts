import { CREDITS } from '../content/credits.ts'
import { celsius, duration, kg, naira, shortDate } from '../format.ts'
import { thawChart } from './chart.ts'
import {
  type CheckedPoint,
  type CheckedTest,
  cutLength,
  type DetectionRow,
  type EvidenceSummary,
  hours,
  type Prediction,
} from './summary.ts'

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const seconds = (ms: number | null) => (ms === null ? '-' : `${(ms / 1000).toFixed(2)} s`)
const cell = (label: string, value: string, className = '') =>
  `<td data-label="${label}"${className ? ` class="${className}"` : ''}>${value}</td>`

export function savedClaim({ kgSaved, realCuts }: EvidenceSummary): string {
  if (kgSaved === null) return 'Every cut ends with a count.'
  return `${kg(kgSaved)} saved across ${realCuts} real ${realCuts === 1 ? 'cut' : 'cuts'}.`
}

function outsideRun({ outsideRun: run }: EvidenceSummary): string {
  if (!run) {
    return '<p>Not run yet. One person outside the team will take Still Cold through one real cut on their own device.</p>'
  }
  const amounts = (['atStake', 'used', 'kept', 'binned'] as const).map((key) => {
    const value = run.kg ? kg(run.kg[key]) : 'not logged'
    return cell(
      { atStake: 'At stake', used: 'Used in time', kept: 'Kept', binned: 'Binned' }[key],
      run.naira ? `${value}, ${naira(run.naira[key])}` : value,
    )
  })
  return `<p>${escapeHtml(run.name)}, ${escapeHtml(run.trade)}. A cut of ${duration(cutLength(run))} on ${shortDate(Date.parse(run.start))}, noticed by ${escapeHtml(run.noticedBy)}.</p>
    <table><thead><tr><th>At stake</th><th>Used in time</th><th>Kept</th><th>Binned</th></tr></thead><tbody><tr>${amounts.join('')}</tr></tbody></table>
    ${run.sentence ? `<blockquote>${escapeHtml(run.sentence)}</blockquote>` : ''}`
}

function detectionRow({ signal, where, planned, result, notRun }: DetectionRow): string {
  const head = `<th scope="row">${signal}<small>${where}</small></th>`
  if (!result) return `<tr>${head}<td colspan="5" class="not-run">${notRun}</td></tr>`
  return `<tr>${head}${[
    cell('Trials', `${result.trials} of ${planned} planned`),
    cell('Noticed', String(result.noticed)),
    cell('Median delay', seconds(result.medianMs)),
    cell('Worst delay', seconds(result.worstMs)),
    cell('Worst start-time error', seconds(result.worstStartErrorMs)),
  ].join('')}</tr>`
}

function predictionText(point: CheckedPoint, { value, off, miss }: Prediction): string {
  const isTemperature = point.kind === 'temperature'
  const predicted = isTemperature ? celsius(value) : hours(value)
  const gap = isTemperature ? `${off.toFixed(1)} °C off` : `${Math.round(off * 100)}% off`
  return `${predicted}<small>${miss ? '<b class="flag">Miss</b> ' : ''}${gap}</small>`
}

function thawRow(point: CheckedPoint): string {
  const published =
    point.kind === 'temperature'
      ? `${celsius(point.celsius)} at ${hours(point.hours)}`
      : `${celsius(point.celsius)} at about ${hours(point.hours)}`
  const basis = point.basis === 'measured' ? 'measured' : 'the author’s projection'
  return `<tr><th scope="row">${published}<small>${basis}</small></th>${cell('Slow edge', predictionText(point, point.slow))}${cell('Fast edge', predictionText(point, point.fast))}</tr>`
}

function thawTable(name: string, tests: CheckedTest[]): string {
  const [first] = tests
  if (!first) return ''
  return `<section class="thaw-table">
    <h3>${name}</h3>
    <p><a href="${first.link}">${first.source}</a></p>
    <table><thead><tr><th>Published figure</th><th>Slow edge</th><th>Fast edge</th></tr></thead>
    ${tests
      .map(
        (test) =>
          `<tbody>${tests.length > 1 ? `<tr><th colspan="3" class="group">${test.name.split(', ')[1]}</th></tr>` : ''}${test.points.map(thawRow).join('')}</tbody>`,
      )
      .join('')}</table>
    ${tests.map((test) => `<p class="small">${test.conditions} ${test.notes}</p>`).join('')}
  </section>`
}

function observed(summary: EvidenceSummary): { yes: string[]; no: string[] } {
  const ran = summary.detection.filter((row) => row.result)
  const yes = ['The thaw estimate against two published tests.']
  const no = ['Any freezer of our own. None was measured.']
  if (ran.length > 0) yes.push(`Detection delays: ${ran.map((row) => row.where).join('; ')}.`)
  no.push(ran.length > 0 ? 'Any device not listed.' : 'Detection delays. No timed pulls yet.')
  if (summary.realCuts > 0) {
    yes.push(`${summary.realCuts} real cuts, with their outcomes.`)
    no.push('Cuts longer than the longest recorded.')
  } else {
    no.push('A real cut with Still Cold running.')
  }
  if (summary.outsideRun) {
    yes.push('One outside run.')
    no.push('Repeat use by the tester.')
  } else {
    no.push('An outside tester.')
  }
  no.push('Microsoft Edge. It has the same battery signal and is untested here.')
  return { yes, no }
}

const FILES = [
  ['summary.json', 'Every number on this page'],
  ['detection-trials.json', 'Timed charger pulls'],
  ['published-tests.json', 'The two warm-up tests'],
  ['real-cuts.json', 'Real cuts'],
  ['grid-failures.json', 'The two grid failures used in the demo replays'],
  ['outside-run.json', 'The outside run'],
]

export function evidencePage(summary: EvidenceSummary): string {
  const [first, ...second] = summary.thaw
  const list = (entries: string[]) => `<ul>${entries.map((e) => `<li>${e}</li>`).join('')}</ul>`
  const { yes, no } = observed(summary)
  return `
  <header class="top">
    <a class="brand" href="../">Still Cold</a>
    <nav><a href="../app/#/demo">Demo</a><a href="../app/">My freezer</a></nav>
  </header>
  <main>
    <h1>${savedClaim(summary)}</h1>
    ${summary.kgSaved === null ? '<p class="lead">No real cut has been recorded with Still Cold yet, so this page has no kilo figure.</p>' : ''}
    <section><h2>The outside run</h2>${outsideRun(summary)}</section>
    <section>
      <h2>How fast a cut is noticed</h2>
      <table class="detection">
        <thead><tr><th>Signal</th><th>Trials</th><th>Noticed</th><th>Median delay</th><th>Worst delay</th><th>Worst start-time error</th></tr></thead>
        <tbody>${summary.detection.map(detectionRow).join('')}</tbody>
      </table>
      <p class="small">Pulls are timed by hand, so each figure carries human reaction time. A pull not noticed within 60 seconds is a miss.</p>
    </section>
    <section>
      <h2>The thaw estimate against two published tests</h2>
      <p class="lead">No freezer was measured for this build. There was no thermometer. The estimate is checked only against figures two other people published.</p>
      <div class="charts">${summary.thaw.map((test) => `<figure><figcaption>${test.name}</figcaption>${thawChart(test)}</figure>`).join('')}</div>
      <p class="key"><span class="k measured"></span>Measured by the author <span class="k projected"></span>Projected by the author <span class="k missed"></span>Where an edge missed <span class="k banded"></span>The estimate’s band</p>
      <p>A miss is over 2 °C or over 25% of the time. The largest is ${summary.thawWorstMissCelsius.toFixed(1)} °C. The two tests differ from each other by about three times, so the app shows a band and never one number. The estimate moves no deadline.</p>
      <div class="two">${first ? thawTable('First published test', [first]) : ''}${thawTable('Second published test', second)}</div>
    </section>
    <section><h2>Observed, and not</h2><div class="two"><div><h3>Observed</h3>${list(yes)}</div><div><h3>Not observed</h3>${list(no)}</div></div></section>
    <section>
      <h2>The files</h2>
      <ul class="files">${FILES.map(([file, label]) => `<li><a href="./${file}" download>${file}</a><span>${label}</span></li>`).join('')}</ul>
      <p class="small">The demo replays use the published times of the grid failures of 16 and 17 December 2026. They are not a household’s log.</p>
    </section>
    <section><h2>What this builds on</h2><ul class="credits">${CREDITS.map((credit) => `<li><h3>${credit.name}</h3><p>${credit.gave}</p><p>Still Cold adds: ${credit.adds}</p><p>${credit.links.map((link) => `<a href="${link.href}">${link.label}</a>`).join(' ')}</p></li>`).join('')}</ul></section>
  </main>`
}
