import { expect, type Page, test } from '@playwright/test'
import { giveBattery, takeBattery } from './fake-battery.ts'

const MINUTE = 60_000

async function setUp(page: Page) {
  await page.goto('/app/')
  await expect(page.getByTestId('headline')).toHaveText('0 kg to save.')
  await page.getByRole('button', { name: 'Household freezer' }).click()
  await expect(page.getByTestId('headline')).toHaveText('6.5 kg to save.')
  await page.getByRole('button', { name: 'Start watching' }).click()
  await expect(page.getByTestId('headline')).toHaveText('6.5 kg being kept cold.')
}

test('a pulled charger starts the clock, survives a reload, and an air reading clears nothing', async ({
  page,
}) => {
  await page.clock.install()
  await giveBattery(page)
  await setUp(page)
  await expect(page.getByText('The clock starts by itself when it goes.')).toBeVisible()
  await page.evaluate(() => window.setCharging(false))
  await expect(page.getByTestId('headline')).toHaveText('6.5 kg still saveable.')
  for (let minute = 0; minute < 60; minute += 1) await page.clock.runFor(MINUTE)
  await page.evaluate(() => window.setCharging(true))
  await expect(page.getByTestId('headline')).toHaveText(/^Light is back after 1 h/)

  await page.getByRole('textbox', { name: 'Food temperature' }).first().fill('2')
  await page.getByRole('radio', { name: 'In the air' }).check()
  await expect(page.getByText('It clears nothing.')).toBeVisible()
  await page.getByRole('radio', { name: 'Still hard' }).check()
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByTestId('headline')).toHaveText('Saved 6.5 kg of 6.5 kg at stake.')

  await page.reload()
  await page.getByRole('link', { name: 'Now' }).click()
  await expect(page.getByTestId('headline')).toHaveText('Light is back. 6.5 kg kept.')
  await expect(page.getByText(/1 h of the fridge’s 4 h is used/)).toBeVisible()

  await page.getByRole('button', { name: 'Add a reading' }).click()
  await page.getByLabel('Temperature, °C').fill('3')
  await page.getByRole('radio', { name: 'In a glass of water on the shelf' }).check()
  await page.getByRole('button', { name: 'Save reading' }).click()
  await expect(page.getByTestId('headline')).toHaveText('6.5 kg being kept cold.')
})

test('a silent period is asked about, and No removes it', async ({ page }) => {
  await page.clock.install()
  await giveBattery(page)
  await setUp(page)
  await page.clock.runFor(20_000)
  await page.goto('about:blank')
  await page.clock.fastForward(95 * MINUTE)
  await page.goto('/app/')
  await expect(page.getByText(/This device was off from/)).toBeVisible()
  await expect(page.getByText(/of the fridge’s 4 h is used/)).toBeVisible()
  await page.getByRole('button', { name: 'No, the light stayed on' }).click()
  await expect(page.getByTestId('headline')).toHaveText('6.5 kg being kept cold.')
})

test('without a battery signal, Light gone is a main button and can be back-dated', async ({
  page,
}) => {
  await takeBattery(page)
  await setUp(page)
  await expect(page.getByText(/starts by itself/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Light gone' }).click()
  await page.getByRole('button', { name: '15 minutes ago' }).click()
  await expect(page.getByText(/, 15 min ago\./)).toBeVisible()
  await page.getByRole('button', { name: 'Light back' }).click()
  await expect(page.getByTestId('headline')).toHaveText(/^Light is back after 15 min/)
})
