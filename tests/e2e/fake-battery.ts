import type { Page } from '@playwright/test'

declare global {
  interface Window {
    setCharging(charging: boolean): void
  }
}

/** Gives the page a charger the test can pull. Headless browsers in CI have no real battery. */
export async function giveBattery(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const battery = Object.assign(new EventTarget(), { charging: true, level: 0.9 })
    Object.defineProperty(navigator, 'getBattery', { value: async () => battery })
    window.setCharging = (charging) => {
      battery.charging = charging
      battery.dispatchEvent(new Event('chargingchange'))
    }
  })
}

export async function takeBattery(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'getBattery', { value: undefined })
  })
}
