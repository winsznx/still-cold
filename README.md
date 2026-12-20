# Still Cold

**When a power cut hits, this offline web app starts the clock on your freezer and tells you what to cook first, so less food goes to waste.**

[![CI](https://github.com/winsznx/still-cold/actions/workflows/ci.yml/badge.svg)](https://github.com/winsznx/still-cold/actions/workflows/ci.yml)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-0B5D6B)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-0B5D6B)

**[Open the demo freezer](https://still-cold.vercel.app/app/#/demo)** · [Site](https://still-cold.vercel.app) · [Evidence](https://still-cold.vercel.app/evidence/)

Leave a phone or laptop on charge with Still Cold open. When the light goes, the charger stops, and the app starts counting. It lists the food by how long each item has left, writes the message that tells the house what to cook, and asks about the food when the light is back. Each cut ends with a count in kilos and naira of what was kept, used in time and binned.

![The demo freezer just after a cut: 12 kg still saveable, both clocks running, and three items to cook first](public/captures/cut-after.webp)

## For judges

Open the [demo freezer](https://still-cold.vercel.app/app/#/demo). Laptop on charge? Use Chrome and pull the charger. Desktop, or another browser? Press **SIMULATED cut**. Speed ×600 shows four hours in 24 seconds. There is nothing to install and no sign-up.

| Criterion | Where to look | One number |
|---|---|---|
| Impact on the waste problem | The [cook-first list](https://still-cold.vercel.app/app/#/demo/cook) right after a cut | 3 items to cook first save 4.5 kg of the demo's 12 kg |
| Technical execution | [`src/engine`](src/engine) and its tests | 68 numbered cases, 83 unit tests, 8 browser tests |
| Feasibility | The network tab, then the same page with the network off | 0 servers, 0 accounts, 0 third-party requests |
| Presentation | The [evidence page](https://still-cold.vercel.app/evidence/), misses included | 9.1 °C, the largest miss against a published reading |

What it can't do is in [Scope and limits](#scope-and-limits).

## What it is

- A sensor: the charger of the device it runs on.
- A clock for each item, not one for the whole freezer.
- A cook-first order with a time against each item.
- A drafted message you send from your own WhatsApp.
- A short check when the light is back: how does the food feel?
- A loss log in kilos and naira.
- An evidence page that shows what was measured and what wasn't.

## The problem

1. **Stock is lost by the carton.** A frozen-food vendor told [ThisDay](https://www.thisdaylive.com/2026/11/09/two-decades-of-power-reforms-yet-nigerians-remain-in-darkness-as-households-businesses-count-their-losses/) she lost goods worth more than ₦300,000.
2. **Households stop buying in bulk.** [Daily Trust](https://dailytrust.com/businesses-bleed-as-blackout-worsens/) reports a Kano seller who lost over ₦300,000 after a 48-hour outage, and households that gave up buying food in bulk.
3. **The losses repeat.** One cold room threw out ₦750,000 of frozen food in September and ₦550,000 in October, per [Saturday PUNCH, carried by Parrot Nigeria](https://parrotnigeria.com/2026/11/21/manufacturers-frozen-food-dealers-groan-as-blackouts-persist/).

The published limits for food in a power cut are clear, but they only help if you know when the power went. Still Cold writes that time down for you, every time, and turns it into a list.

## How it works

```mermaid
flowchart LR
  A[Charger stops] --> C[Cut opens]
  B[Light gone button] --> C
  H[Silent heartbeat] --> C
  C --> D[A clock per item]
  D --> E[Cook-first order]
  E --> F[Drafted message]
  C --> G[Light is back]
  G --> I[Check the food]
  I --> J[Loss log in kg and naira]
```

1. In Chrome the page reads the [battery signal](https://developer.mozilla.org/en-US/docs/Web/API/Battery_Status_API). A charger that stops opens a cut.
2. A beat every 15 seconds is the fallback. If the page was closed or the device died, the gap is counted in full and you are asked whether the light was out.
3. Each item counts down from the [published limits](https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage): 4 hours in a closed fridge, 48 hours in a full freezer, 24 hours in a half-full one.
4. Time adds up across cuts. Light coming back doesn't reset it. Only a check does: ice still in the food, or a reading of 4 °C or below.
5. A fridge reading counts only if it was taken in the food or in a glass of water on the shelf. A fridge cools its air in minutes while the food stays warm, so an air reading clears nothing.
6. Nothing in the app makes a limit longer.

## Key features

| Area | Capability |
|---|---|
| Detection | Battery signal, heartbeat, back-dated button, screen kept on while watching |
| Clock | Per item, carried across cuts, shortened at once by a warm reading |
| Order | Least time left first, with the kilos you save by cooking the first group |
| Message | Written from the same record as the list, so the two can't disagree |
| Check | Feel of the food, optional thermometer, a verdict for each item |
| Log | At stake, used in time, kept, binned, used late and undecided. Exports as JSON |
| Estimate | A band for the freezer's temperature. It informs and moves no deadline |
| Offline | Every file is stored on the first visit |
| Demo | SIMULATED cut, and replays of the grid failures of 16 and 17 December 2026 from their published times |

## Verified results

Every figure is built from the raw files in [`evidence/`](evidence) by `pnpm evidence`.

**Thaw estimate.** No freezer was measured for this build. The estimate is checked only against two tests other people published. A miss is over 2 °C or over 25% of the time.

| Published figure | Slow edge | Fast edge |
|---|---|---|
| [First test](https://woodgears.ca/heating/freezer.html): −14 °C at 3.5 h, measured | −16.6 °C, **miss** | −10.5 °C, **miss** |
| First test: −11.5 °C at 7.5 h, measured | −13.0 °C | −2.4 °C, **miss** |
| First test: −5 °C at about 18 h, the author's projection | 18.4 h | 6.1 h, **miss** |
| First test: 0 °C at about 26 h, the author's projection | 27.3 h | 9.0 h, **miss** |
| [Second test](https://www.nooutage.com/freezer.htm), 100 lb of ice: 0 °C at about 8 h | 24.4 h, **miss** | 8.0 h |
| Second test, 210 lb of ice: 0 °C at about 20 h | 49.1 h, **miss** | 20.0 h |

The fast edges were set from the second test, so they match it by construction. The two tests differ by about three times, which is why the app shows a band and never one number.

**Detection delay.** The timed charger pulls haven't been run. The table on the evidence page fills in from the exported logs when they are.

**Real cuts and the outside run.** None recorded yet.

## How it is built

A static site in TypeScript with Preact and Vite. The engine is pure: it takes the time as an argument and touches no clock, screen or storage. The list, the headline and the message are rendered from one decision record. Numbers on public pages come from evidence files and nowhere else.

| Milestone | State |
|---|---|
| Engine, detection, check, log, message, demo, offline copy | Built |
| Evidence page and the check against two published tests | Built |
| Timed detection trials in Chrome | Next |
| One real cut run by someone outside the team | Next |
| A log of a real freezer with a thermometer | Planned |

Claude Code was the coding and planning assistant.

**What this builds on**

| Credit | What it gave | What Still Cold adds |
|---|---|---|
| [FoodSafety.gov](https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage) and [CDC](https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html) | The limits, and the check: ice crystals, or 4 °C or below | The limits applied to each item by itself and carried across repeated cuts |
| The free Android charger-alarm apps. [OutagePing](https://outageping.com/power-outage-alarm-app) is the one read for this build | Proof that a phone on charge can notice a power cut | What to do with the food once the cut is noticed, in a browser, with nothing to install |
| [Outage Ready's Food Safety Timer](https://www.beoutageready.com/tools/food-safety-timer) | Hours without power turned into a keep-or-toss answer | A clock that starts itself, a cook-first order, the drafted message, the count |
| ShelfLoop, built for this same event | A household food plan built around dates | A plan built around the hours a power cut leaves |

## Quick start

You need Node 24 and [pnpm](https://pnpm.io/installation).

```sh
git clone https://github.com/winsznx/still-cold.git
cd still-cold
pnpm install
pnpm dev
```

Open the address it prints, then `/app/#/demo`.

## Reproduce the results

1. `pnpm install`
2. `pnpm test` runs the 83 unit tests.
3. `pnpm evidence` rebuilds `evidence/summary.json` from the raw files.
4. `pnpm build`
5. `pnpm exec playwright install chromium`, then `pnpm test:e2e` runs the demo from the landing page to the loss log.
6. `pnpm preview`, then open http://localhost:4173/evidence/

## Run it anywhere

| Where | How |
|---|---|
| A laptop | `pnpm build && pnpm preview` |
| Any static host | Upload `dist/`. Paths are relative, so a sub-folder works |
| Vercel | `vercel deploy --prod`. Settings are in `vercel.json` |

The battery signal and the screen lock need HTTPS or localhost.

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` | Runs the site with live reload |
| `pnpm build` | Builds `dist/` and the offline copy |
| `pnpm preview` | Serves `dist/` on port 4173 |
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks style and common mistakes |
| `pnpm test` | Runs the unit tests |
| `pnpm test:e2e` | Runs the browser tests in Chromium |
| `pnpm test:e2e:firefox` | Runs the same tests in Firefox |
| `pnpm evidence` | Rebuilds the evidence summary |
| `pnpm captures` | Retakes the landing pictures from a running preview |

## Project structure

```
app/            the app's entry page
evidence/       published figures, raw logs and the built summary
public/         fonts, icon, manifest, landing pictures
scripts/        evidence build, page build, picture taking
sensor-test/    the page used to time charger pulls
src/
  engine/       limits, clocks, checks and the loss count
  thaw/         the freezer estimate
  detection/    battery signal, heartbeat, screen lock
  decision/     the one record every screen reads
  message/      the drafted message
  session/      saved state and how it changes
  store/        browser storage
  demo/         demo freezer, SIMULATED cut, replays
  screens/      the app
  landing/      the landing page
  evidence/     the evidence page
tests/e2e/      browser tests
```

## Documentation

- [Evidence page](https://still-cold.vercel.app/evidence/)
- [`llms.txt`](llms.txt), a short map for language models
- [`llms-full.txt`](llms-full.txt), this README and the evidence summary as plain text

## Scope and limits

- The clock starts by itself in Chrome on a device with a battery. Edge has the same signal, so it is supported, but it is untested. Other browsers use the "Light gone" button.
- A running page is needed. If it is closed, the gap is found and asked about when it opens again.
- The thaw estimate rests on two published tests. No freezer was measured for this build.
- No real cut has been recorded with Still Cold yet, and nobody outside the team has tested it.
- Door openings are not counted.

The naira in the demo is an example of ₦1,000 per kg, not a market price.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) and [SECURITY.md](SECURITY.md). Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Licence

[MIT](LICENSE). The IBM Plex fonts are under the [SIL Open Font License](public/fonts/OFL.txt).
