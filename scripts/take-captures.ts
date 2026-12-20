/** Takes the landing page's pictures from the built app. Run `pnpm build && pnpm preview` first. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:4173'
const out = 'public/captures'
mkdirSync(out, { recursive: true })

const PHONE = { width: 390, height: 780 }
const CUT_SCREENS = {
  wide: {
    cut: { width: 1040, height: 720 },
    cook: { width: 720, height: 820 },
    message: { width: 900, height: 600 },
  },
  phone: { cut: PHONE, cook: PHONE, message: PHONE },
}

const browser = await chromium.launch()
const context = await browser.newContext({ deviceScaleFactor: 2, reducedMotion: 'reduce' })
const page = await context.newPage()

const encoder = await context.newPage()

async function save(name: string) {
  const png = (await page.screenshot()).toString('base64')
  const webp = await encoder.evaluate(async (source) => {
    const image = new Image()
    image.src = `data:image/png;base64,${source}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.naturalWidth, image.naturalHeight)
    canvas.getContext('2d')?.drawImage(image, 0, 0)
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  }, png)
  writeFileSync(`${out}/${name}.webp`, Uint8Array.from(webp))
}

async function openDemo(on: Page, size: typeof PHONE) {
  await on.setViewportSize(size)
  await on.goto(`${base}/app/#/demo`)
  await on.reload()
  await on.getByRole('button', { name: 'SIMULATED cut' }).waitFor()
}

async function saveCutScreens(sizes: typeof CUT_SCREENS.wide, suffix: string) {
  await openDemo(page, sizes.cut)
  await save(`cut-before${suffix}`)
  await page.getByRole('button', { name: 'SIMULATED cut' }).click()
  await page.waitForTimeout(2_000)
  await save(`cut-after${suffix}`)
  await page.setViewportSize(sizes.cook)
  await page.goto(`${base}/app/#/demo/cook`)
  await page.getByText('Raw fish').first().waitFor()
  await save(`cook${suffix}`)
  await page.setViewportSize(sizes.message)
  await page.goto(`${base}/app/#/demo/message`)
  await page.getByRole('link', { name: 'Send on WhatsApp' }).waitFor()
  await save(`message${suffix}`)
}

await saveCutScreens(CUT_SCREENS.wide, '')
await saveCutScreens(CUT_SCREENS.phone, '-phone')

await openDemo(page, PHONE)
await page.getByRole('button', { name: 'SIMULATED cut' }).click()
await page.waitForTimeout(2_000)
await save('clock')

await openDemo(page, PHONE)
await page.getByRole('button', { name: 'SIMULATED cut' }).click()
await page.getByRole('radio', { name: '×600' }).check()
await page.waitForTimeout(6_000)
await page.getByRole('button', { name: 'End cut' }).click()
await page.getByRole('button', { name: 'Next: the freezer' }).click()
await page.getByRole('button', { name: 'Next: the result' }).click()
await page.getByRole('button', { name: 'Confirm' }).click()
await page.getByTestId('log-entry').waitFor()
await save('log')

await page.goto(`${base}/app/#/setup`)
await page.getByRole('button', { name: 'Household freezer' }).click()
await save('setup')

await browser.close()
