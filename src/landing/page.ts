import { thawChart } from '../evidence/chart.ts'
import { savedClaim } from '../evidence/page.ts'
import type { EvidenceSummary } from '../evidence/summary.ts'

export const REPO_URL = 'https://github.com/winsznx/still-cold'

const buttons = `<div class="buttons">
  <a class="button primary" href="./app/#/demo">Try the demo freezer</a>
  <a class="button" href="./app/#/setup">Set up my freezer</a>
</div>`

interface Section {
  id: string
  label: string
  claim: string
  line: string
  visual: string
  after?: string
}

const capture = (name: string, alt: string, isFirst = false) =>
  `<img src="./captures/${name}.webp" alt="${alt}" ${isFirst ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />`

/** Below 900 px the phone layout of the same screen is served. */
const bothCaptures = (name: string, alt: string) =>
  `<picture><source media="(max-width: 899px)" srcset="./captures/${name}-phone.webp" />${capture(name, alt)}</picture>`

function sections(summary: EvidenceSummary): Section[] {
  const { headline, thaw } = summary
  return [
    {
      id: 'top',
      label: 'Still Cold',
      claim: 'When the light goes, save what is in the freezer.',
      line: 'A phone on charge starts the clock by itself and tells you what to cook first.',
      visual: capture(
        'clock',
        'The live clock in the demo: 12 kg still saveable, with time left for the fridge and the freezer.',
        true,
      ),
      after: buttons,
    },
    {
      id: 'cut',
      label: 'The cut',
      claim: headline
        ? `The clock starts ${headline.medianSeconds.toFixed(1)} seconds after the light goes.`
        : 'The clock starts by itself when the light goes.',
      line: headline
        ? `Measured over ${headline.trials} charger pulls on Chrome. You time nothing, so the food keeps every minute it has.`
        : 'You time nothing, so the food keeps every minute it has.',
      visual: `<div class="swap">${bothCaptures('cut-before', 'The demo freezer with the light on: 12 kg at stake.')}${bothCaptures('cut-after', 'The same screen after the cut, dark, with both clocks running.')}</div>`,
    },
    {
      id: 'cook',
      label: 'Cook first',
      claim: 'Fish tonight. The chicken can wait till morning.',
      line: 'Every item gets a deadline. The list re-orders as the hours pass.',
      visual: bothCaptures(
        'cook',
        'The cook-first list: raw fish, cooked stew and milk first, then the freezer.',
      ),
    },
    {
      id: 'message',
      label: 'The message',
      claim: 'One tap tells the house.',
      line: 'It writes the plan for whoever is near the stove. You press send.',
      visual: bothCaptures('message', 'The drafted message, ready to send on WhatsApp.'),
    },
    {
      id: 'saved',
      label: 'Food saved',
      claim: savedClaim(summary),
      line: 'Every cut is logged in kilos and naira, binned food included.',
      visual: capture(
        'log',
        'The loss log of a demo cut: at stake, used in time, kept and binned.',
      ),
    },
    {
      id: 'measured',
      label: 'Measured',
      claim: 'Checked against two published freezer tests, misses included.',
      line: 'The thaw estimate sits beside the figures two other people measured.',
      visual: `<div class="charts">${thaw.map((test) => `<figure><figcaption>${test.name}</figcaption>${thawChart(test)}</figure>`).join('')}</div>`,
    },
    {
      id: 'start',
      label: 'Start',
      claim: 'Set up in a minute. Free. No account.',
      line: 'Works offline once opened. Chrome starts the clock by itself. Any browser can tap “Light gone”.',
      visual: capture('setup', 'The setup screen, with the kilos to save at the top.'),
      after: `${buttons}<p class="links"><a href="./evidence/">Evidence</a><a href="${REPO_URL}">Repo</a></p>`,
    },
  ]
}

export function landingPage(summary: EvidenceSummary): string {
  return `<main>${sections(summary)
    .map(({ id, label, claim, line, visual, after = '' }, index) => {
      const level = index === 0 ? 'h1' : 'h2'
      return `<section id="${id}" class="${id}">
        <div class="text"><p class="label">${label}</p><${level} class="claim">${claim}</${level}><p class="line">${line}</p>${after}</div>
        <div class="visual">${visual}</div>
      </section>`
    })
    .join('')}</main>`
}
