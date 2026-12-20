import { expect, test } from '@playwright/test'
import { giveBattery, takeBattery } from './fake-battery.ts'

const headline = 'headline'

test('judge path with the SIMULATED cut, from landing to the loss log', async ({
  page,
  baseURL,
}) => {
  const outside: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(String(baseURL)) && !request.url().startsWith('data:')) {
      outside.push(request.url())
    }
  })
  await takeBattery(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Try the demo freezer' }).first().click()
  await expect(page.getByText('DEMO', { exact: true })).toBeVisible()
  await expect(page.getByTestId(headline)).toHaveText('Demo freezer: 12 kg at stake.')

  await page.getByRole('button', { name: 'SIMULATED cut' }).click()
  await expect(page.getByTestId(headline)).toHaveText('12 kg still saveable.')
  await expect(page.locator('html')).toHaveAttribute('data-light', 'gone')
  await expect(page.getByText('Cook these 3 first and you save 4.5 kg.')).toBeVisible()
  await expect(page.getByText(/^\[DEMO\] Light went at/)).toBeVisible()

  await page.getByRole('radio', { name: '×600' }).check()
  await expect(page.getByText(/TIME SPED UP/)).toBeVisible()
  await expect(page.getByTestId(headline)).toHaveText(/^Cook 3 items now/, { timeout: 25_000 })

  await page.getByRole('button', { name: 'End cut' }).click()
  await expect(page.getByTestId(headline)).toHaveText(/^Light is back after/)
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByTestId(headline)).toHaveText('Saved 11 kg of 12 kg at stake · ₦11,000.')
  await expect(page.getByTestId('log-entry')).toHaveCount(1)
  expect(outside).toEqual([])
})

test('P10: with no battery signal the demo shows SIMULATED and both replays, and no charger line', async ({
  page,
}) => {
  await takeBattery(page)
  await page.goto('/app/#/demo')
  await expect(page.getByRole('button', { name: 'SIMULATED cut' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^REPLAY/ })).toHaveCount(2)
  await expect(page.getByTestId('sensor')).toContainText('No power signal in this browser')
  await expect(page.getByText('Pull your charger.')).toHaveCount(0)
})

test('P11: with the signal the demo asks for a pull and keeps the buttons', async ({ page }) => {
  await giveBattery(page)
  await page.goto('/app/#/demo')
  await expect(page.getByText('Pull your charger.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'SIMULATED cut' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^REPLAY/ })).toHaveCount(2)
  await page.evaluate(() => window.setCharging(false))
  await expect(page.getByTestId(headline)).toHaveText('12 kg still saveable.')
  await page.evaluate(() => window.setCharging(true))
  await expect(page.getByTestId(headline)).toHaveText(/^Light is back after/)
})

test('a replay runs to its end and opens the check', async ({ page }) => {
  await page.goto('/app/#/demo')
  await page.getByRole('button', { name: /^REPLAY.*17 Dec/ }).click()
  await expect(page.getByText(/Times as published, not from one household/)).toBeVisible()
  await expect(page.getByTestId(headline)).toHaveText(/^Light is back after 3 h 36 min/, {
    timeout: 30_000,
  })
})

test('the second visit works with the network off', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.goto('/app/#/demo')
  await expect(page.getByTestId(headline)).toHaveText('Demo freezer: 12 kg at stake.')
  await page.goto('/evidence/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
