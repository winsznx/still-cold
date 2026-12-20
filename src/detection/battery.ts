interface BatteryManager extends EventTarget {
  readonly charging: boolean
  readonly level: number
}

type BatteryNavigator = { getBattery?: () => Promise<BatteryManager> }

export interface PowerSignal {
  charging(): boolean
  level(): number
  onChange(listener: (charging: boolean) => void): () => void
}

/** Resolves to null where the browser has no battery signal. Feature check only, never the browser's name. */
export async function openPowerSignal(
  nav: BatteryNavigator = navigator as BatteryNavigator,
): Promise<PowerSignal | null> {
  if (typeof nav.getBattery !== 'function') return null
  let battery: BatteryManager
  try {
    battery = await nav.getBattery()
  } catch {
    return null
  }
  return {
    charging: () => battery.charging,
    level: () => battery.level,
    onChange(listener) {
      const handler = () => listener(battery.charging)
      battery.addEventListener('chargingchange', handler)
      return () => battery.removeEventListener('chargingchange', handler)
    },
  }
}
