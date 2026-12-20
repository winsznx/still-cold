import { openPowerSignal } from '../src/detection/battery.ts'
import { browserName, deviceClass } from '../src/detection/device.ts'
import { BEAT_EVERY_MS, type Beat, readBeat } from '../src/detection/heartbeat.ts'
import { browserScreenLockHost, keepScreenOn } from '../src/detection/screenLock.ts'
import {
  MISS_AFTER_MS,
  summariseTrials,
  type Trial,
  type TrialSignal,
} from '../src/detection/trials.ts'
import { openDatabase, readAll, readLast, write } from '../src/store/idb.ts'

interface LogEvent {
  id: string
  at: number
  what: string
}

const MODES: Record<TrialSignal, { label: string; help: string }> = {
  battery: {
    label: 'Battery signal',
    help: 'Press Mark pull (or Space) at the same instant the charger comes out. Plug back after 10 seconds.',
  },
  poll: {
    label: 'Heartbeat poll, tab in front',
    help: 'The battery event is ignored. Mark and pull as before, then wait for the next beat.',
  },
  'poll-hidden': {
    label: 'Heartbeat poll, tab hidden',
    help: 'Hide this tab for over 5 minutes. Return, mark and pull, then hide it again at once.',
  },
  gap: {
    label: 'Heartbeat gap',
    help: 'Press Mark, close this tab for 10 minutes, then open it again.',
  },
  button: {
    label: 'Light gone button',
    help: 'Someone else pulls the charger without telling you. Tap Light gone when you notice.',
  },
}

const root = document.querySelector<HTMLElement>('#root')
if (!root) throw new Error('Sensor test root is missing')

const db = await openDatabase('still-cold-sensor-test', { beats: 'at', events: 'id', trials: 'id' })
const events = (await readAll<LogEvent>(db, 'events')).sort((a, b) => a.at - b.at)
const trials = (await readAll<Trial>(db, 'trials')).sort((a, b) => a.markedAt - b.markedAt)
let beats = (await readAll<Beat>(db, 'beats')).length
let previousBeat = await readLast<Beat>(db, 'beats')
let mode: TrialSignal = 'battery'
let openTrial: Trial | null = trials.find((t) => t.signal === 'gap' && t.noticedAt === null) ?? null
let lastPowerOffAt: number | null = null

const power = await openPowerSignal()
const lock = keepScreenOn(browserScreenLockHost(), (state) => log(`screen lock ${state}`))

function log(what: string, at = Date.now()) {
  const event = { id: crypto.randomUUID(), at, what }
  events.push(event)
  void write(db, ['events'], (store) => store('events').put(event))
  render()
}

function saveTrial(trial: Trial) {
  if (!trials.includes(trial)) trials.push(trial)
  void write(db, ['trials'], (store) => store('trials').put(trial))
  render()
}

function startTrial(markedAt: number, note = '') {
  openTrial = {
    id: crypto.randomUUID(),
    signal: mode,
    browser: browserName(),
    deviceClass: deviceClass(),
    markedAt,
    noticedAt: null,
    recordedStart: null,
    note,
  }
  saveTrial(openTrial)
}

function notice(signals: TrialSignal[], noticedAt: number, recordedStart: number) {
  if (!openTrial || !signals.includes(openTrial.signal)) return
  openTrial.noticedAt = noticedAt
  openTrial.recordedStart = recordedStart
  saveTrial(openTrial)
  openTrial = null
}

function expireTrial(now: number) {
  if (!openTrial || openTrial.signal === 'gap' || now - openTrial.markedAt <= MISS_AFTER_MS) return
  openTrial.note = 'Not noticed within 60 seconds'
  saveTrial(openTrial)
  openTrial = null
}

function mark() {
  const now = Date.now()
  if (mode === 'button') {
    log('Light gone tapped', now)
    if (lastPowerOffAt !== null) {
      startTrial(lastPowerOffAt)
      notice(['button'], now, now)
      lastPowerOffAt = null
    }
    return
  }
  startTrial(now)
  log('pull marked', now)
}

power?.onChange((charging) => {
  const now = Date.now()
  lastPowerOffAt = charging ? null : now
  log(charging ? 'charging: true' : 'charging: false', now)
  if (!charging) notice(['battery'], now, now)
})

function beat() {
  const now = Date.now()
  const current: Beat = {
    at: now,
    charging: power?.charging() ?? null,
    visible: document.visibilityState === 'visible',
    screenLockHeld: lock.state() === 'held',
  }
  for (const finding of readBeat(previousBeat, current)) {
    if (finding.kind === 'silence') {
      log(`silent from ${clock(finding.from)} to ${clock(finding.to)}`)
      notice(['gap'], now, finding.from)
    } else if (finding.kind === 'missed-change') {
      log(`beat sees charging: ${finding.charging}`)
      if (!finding.charging) notice(['poll', 'poll-hidden'], now, finding.at)
    } else {
      log(`clock moved back ${Math.round(finding.stepMs / 1000)} s`)
    }
  }
  previousBeat = current
  beats += 1
  expireTrial(now)
  void write(db, ['beats'], (store) => store('beats').put(current))
  render()
}

function clock(at: number): string {
  return new Date(at).toLocaleTimeString('en-GB')
}

function seconds(ms: number | null): string {
  return ms === null ? '-' : `${(ms / 1000).toFixed(2)} s`
}

async function exportLog() {
  const allBeats = await readAll<Beat>(db, 'beats')
  const file = {
    browser: browserName(),
    deviceClass: deviceClass(),
    exportedAt: Date.now(),
    batterySignal: power !== null,
    screenLock: lock.state(),
    screenLockRequests: lock.requests(),
    trials,
    events: events.map(({ at, what }) => ({ at, what })),
    beats: allBeats,
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
  )
  link.download = 'sensor-log.json'
  link.click()
  URL.revokeObjectURL(link.href)
}

function row(label: string, value: string): string {
  return `<div class="row"><dt>${label}</dt><dd>${value}</dd></div>`
}

function render() {
  const now = Date.now()
  const last = events.at(-1)
  const set = (id: string, html: string) => {
    const el = document.getElementById(id)
    if (el && el.innerHTML !== html) el.innerHTML = html
  }
  set(
    'readings',
    [
      row('Battery signal', power ? 'available' : 'not in this browser'),
      row('Charging', power ? String(power.charging()) : '-'),
      row('Level', power ? `${Math.round(power.level() * 100)}%` : '-'),
      row('Screen lock', `${lock.state()}, asked ${lock.requests()}×`),
      row('Tab', document.visibilityState),
      row('Beats', `${beats}`),
      row('Last event', last ? `${Math.round((now - last.at) / 1000)} s ago` : 'none yet'),
    ].join(''),
  )
  const summaries = (Object.keys(MODES) as TrialSignal[]).map((signal) => {
    const s = summariseTrials(trials.filter((t) => t.signal === signal && t !== openTrial))
    return `<tr><th>${MODES[signal].label}</th><td>${s.noticed} of ${s.trials}</td><td>${seconds(s.medianMs)}</td><td>${seconds(s.worstMs)}</td></tr>`
  })
  set('trials', summaries.join(''))
  set('help', MODES[mode].help)
  set('mark', mode === 'button' ? 'Light gone' : 'Mark pull')
  set(
    'events',
    events
      .slice(-40)
      .reverse()
      .map((e) => `<li><time>${clock(e.at)}</time> ${e.what}</li>`)
      .join(''),
  )
}

root.innerHTML = `
  <header>
    <p class="label">Still Cold · sensor test</p>
    <h1>Pull the charger. See it noticed.</h1>
  </header>
  <section class="controls">
    <label for="mode">Signal under test</label>
    <select id="mode">${Object.entries(MODES)
      .map(([key, { label }]) => `<option value="${key}">${label}</option>`)
      .join('')}</select>
    <p id="help"></p>
    <button id="mark" type="button">Mark pull</button>
  </section>
  <dl id="readings"></dl>
  <section>
    <h2>Trials</h2>
    <table><thead><tr><th>Signal</th><th>Noticed</th><th>Median</th><th>Worst</th></tr></thead><tbody id="trials"></tbody></table>
    <p>Pulls are marked by hand, so each figure carries human reaction time.</p>
    <button id="export" type="button" class="quiet">Export log</button>
  </section>
  <section><h2>Events</h2><ol id="events"></ol></section>`

document.getElementById('mark')?.addEventListener('click', mark)
document.getElementById('export')?.addEventListener('click', () => void exportLog())
document.getElementById('mode')?.addEventListener('change', (event) => {
  mode = (event.target as HTMLSelectElement).value as TrialSignal
  render()
})
document.addEventListener('keydown', (event) => {
  const onControl = event.target instanceof HTMLElement && event.target.closest('button, select')
  if (event.code !== 'Space' || event.repeat || onControl) return
  event.preventDefault()
  mark()
})
document.addEventListener('visibilitychange', () => {
  log(`tab ${document.visibilityState}`)
  if (document.visibilityState === 'visible') beat()
})

beat()
setInterval(beat, BEAT_EVERY_MS)
setInterval(() => {
  expireTrial(Date.now())
  render()
}, 1_000)
