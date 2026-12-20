// End-to-end check in a real (headless) Chromium with a fake microphone that "sings" a WAV file.
// Usage: node scripts/e2e.cjs <url> <wav> <outDir>
const { chromium } = require('playwright')
const [url, wav, out] = process.argv.slice(2)

;(async () => {
  const browser = await chromium.launch({
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${wav}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: 'he-IL' })
  await ctx.grantPermissions(['microphone'])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()))
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` })
  const step = (s) => console.log('✓', s)

  await page.goto(url)
  await shot('01-welcome')
  await page.getByRole('button', { name: /בואי נתחיל/ }).click()
  await page.getByText('שירי "לָה" נמוך').waitFor()
  step('calibration screen')
  await shot('02-calibrate')
  await page.getByRole('button', { name: /אני מוכנה/ }).click()
  await page.getByText('עכשיו שירי "לָה" גבוה').waitFor({ timeout: 8000 })
  step('low note heard')
  await page.getByRole('button', { name: /אני מוכנה/ }).click()
  await page.getByText('סיימנו!').first().waitFor({ timeout: 8000 })
  step('calibration done')
  await shot('03-calibrated')
  const range = await page.evaluate(() => JSON.parse(localStorage.getItem('singing-bird-progress')).range)
  console.log('  range', JSON.stringify(range))
  await page.getByRole('button', { name: /למשחקים/ }).click()
  await page.getByText('מה נשחק היום?').waitFor()
  await shot('04-home')
  step('home')

  // Echo game with a fixed range and fixed "random" so the first note is E4 (64).
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem('singing-bird-progress'))
    p.range = { low: 60, high: 72 }
    localStorage.setItem('singing-bird-progress', JSON.stringify(p))
  })
  await page.addInitScript(() => (Math.random = () => 0))
  await page.reload()
  await page.getByRole('button', { name: /משחק ההד/ }).click()
  await page.getByText('רגע לפני שמתחילים').waitFor()
  await shot('05-water')
  await page.getByRole('button', { name: /שתיתי/ }).click()
  step('water reminder')
  await page.getByRole('button', { name: /צליל אחד קל/ }).click()
  await page.waitForTimeout(2600)
  await shot('06-echo-singing')
  await page.getByText(/יש!|מושלם!|וואו!|כל הכבוד!/).waitFor({ timeout: 8000 })
  step('echo: in-tune note recognised')
  await shot('07-echo-success')

  // Ear game (no microphone needed).
  await page.goto(url)
  await page.getByRole('button', { name: /אוזן קשבת/ }).click()
  await page.getByRole('button', { name: /שתיתי/ }).click()
  await page.getByRole('button', { name: /רחוקים מאוד/ }).click()
  await page.getByText('איזה גבוה יותר?').waitFor({ timeout: 6000 })
  await shot('08-ear')
  await page.getByRole('button', { name: /השני/ }).click() // random=0 → second note is higher
  await page.getByText(/נכון!|אוזן של זמרת|מדויק!|כל הכבוד!/).waitFor()
  step('ear: answer checked')

  // Balloon
  await page.goto(url)
  await page.getByRole('button', { name: /בלון הנשימה/ }).click()
  await page.getByRole('button', { name: /שתיתי/ }).click()
  await page.getByRole('button', { name: /מתחילים/ }).click()
  await page.waitForTimeout(4500)
  await shot('09-balloon')
  step('balloon inflating')

  // Parents gate
  await page.goto(url)
  await page.getByRole('button', { name: /להורים/ }).click()
  const q = await page.getByText(/כמה זה/).textContent()
  const [a, b] = q.match(/\d+/g).map(Number)
  await page.locator('input').fill(String(a * b))
  await page.getByRole('button', { name: 'כניסה' }).click()
  await page.getByText('כיול מחדש').waitFor()
  await shot('10-parents')
  step('parents area')
  await browser.close()
})().catch((e) => {
  console.error('FAILED', e.message)
  process.exit(1)
})
