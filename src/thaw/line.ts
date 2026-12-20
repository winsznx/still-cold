import type { Reading } from '../engine/types.ts'
import { celsius, clockTime } from '../format.ts'
import type { FreezerEstimate } from './estimate.ts'

const BAND_WORTH_SHOWING_CELSIUS = 0.5

function measuredText(reading: Reading): string {
  return `Freezer ${celsius(reading.celsius)} (measured ${clockTime(reading.at)})`
}

export function estimateLine(estimate: FreezerEstimate): string | null {
  switch (estimate.kind) {
    case 'none':
      return null
    case 'needs-reading':
      return 'Add a freezer reading to see the estimate.'
    case 'soft':
      return 'Freezer is softening (estimate). Check for ice crystals when the light is back.'
    case 'band': {
      const { low, high, measured } = estimate
      const [cold, warm] = [celsius(Math.round(low)), celsius(Math.round(high))]
      const band = cold === warm ? `about ${cold}` : `between ${cold} and ${warm}`
      if (!measured) return `Freezer ${band} (estimate)`
      const moved = high - measured.celsius >= BAND_WORTH_SHOWING_CELSIUS
      return moved ? `${measuredText(measured)}, now ${band} (estimate)` : measuredText(measured)
    }
  }
}
