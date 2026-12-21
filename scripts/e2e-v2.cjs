// Browser check of version 2 features with a fake microphone singing E4.
// Usage: node scripts/e2e-v2.cjs <url> <wav-of-E4> <outDir>
const { chromium } = require('playwright')
const [url, wav, out] = process.argv.slice(2)

;(async () => {
  const browser = await chromium.launch({
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'],
  })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL' })
  await ctx.grantPermissions(['microphone'])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png` })
  const step = (s) => console.log('✓', s)
  const gate = async () => {
    const q = await page.getByText(/כמה זה/).textContent()
    const [a, b] = q.match(/\d+/g).map(Number)
    await page.locator('input').fill(String(a * b))
    await page.getByRole('button', { name: 'כניסה' }).click()
  }

  await page.goto(url)
  await page.evaluate(() =>
    localStorage.setItem('singing-bird-progress', JSON.stringify({ version: 1, welcomed: true, range: { low: 57, high: 72 } })),
  )
  await page.reload()
  await shot('v2-01-home')
  step('home')

  // Karaoke: built-in song
  await page.getByRole('button', { name: /קריוקי/ }).click()
  await page.getByRole('button', { name: /שתיתי/ }).click()
  await shot('v2-02-songs')
  await page.getByRole('button', { name: /גֶּשֶׁם בָּא/ }).click()
  await shot('v2-03-setup')
  await page.getByRole('button', { name: /לשיר את כל השיר/ }).click()
  await page.waitForTimeout(6000)
  await shot('v2-04-karaoke')
  await page.getByText(/פגעת ב/).waitFor({ timeout: 40000 })
  console.log('  ', await page.getByText(/פגעת ב/).textContent())
  await shot('v2-05-karaoke-result')
  step('karaoke song finished')
  await page.getByRole('button', { name: 'חזרה' }).last().click()

  // My songs: add one with the piano
  await page.getByRole('button', { name: /הוספה ועריכה/ }).click()
  await gate()
  await page.getByRole('button', { name: /שיר חדש/ }).click()
  await page.locator('input.text-input').fill('השיר של הלהקה')
  await page.locator('textarea').fill('שורה ראשונה\nשורה שנייה')
  await page.getByRole('button', { name: /להקיש בפסנתר/ }).click()
  await page.getByRole('button', { name: /התחלה/ }).click()
  await page.getByRole('button', { name: /שורה חדשה/ }).click()
  const key = (name) => page.locator('.piano__key', { hasText: name }).first()
  for (const k of ['מי', 'מי', 'סול']) {
    await key(k).dispatchEvent('pointerdown', { pointerId: 1 })
    await page.waitForTimeout(350)
    await key(k).dispatchEvent('pointerup', { pointerId: 1 })
    await page.waitForTimeout(120)
  }
  await page.getByRole('button', { name: /שורה חדשה/ }).click()
  for (const k of ['מי', 'רה', 'דו']) {
    await key(k).dispatchEvent('pointerdown', { pointerId: 1 })
    await page.waitForTimeout(350)
    await key(k).dispatchEvent('pointerup', { pointerId: 1 })
    await page.waitForTimeout(120)
  }
  await shot('v2-06-piano')
  await page.getByRole('button', { name: /סיום/ }).click()
  await page.getByText(/נקלטו 6 צלילים ו־2 שורות/).waitFor()
  await shot('v2-07-editor')
  await page.getByRole('button', { name: /שמירה/ }).click()
  step('song made with the piano')
  await page.locator('.icon-btn').first().click() // back to karaoke
  await page.getByRole('button', { name: /השיר של הלהקה/ }).click()
  await page.getByRole('button', { name: /שורה ראשונה/ }).click() // practise one line
  await page.waitForTimeout(3500)
  await shot('v2-08-my-song-line')
  step('my song plays')

  // Siren
  await page.goto(url)
  await page.getByRole('button', { name: /סירנה/ }).click()
  await page.getByRole('button', { name: /שתיתי/ }).click()
  await page.getByRole('button', { name: /גלים קטנים/ }).click()
  await page.waitForTimeout(8000)
  await shot('v2-09-siren')
  await page.getByText(/היית על הקו/).waitFor({ timeout: 20000 })
  step('siren finished')

  // Workout, badges, parents
  await page.goto(url)
  await page.getByRole('button', { name: /אימון יומי/ }).click()
  await shot('v2-10-workout')
  await page.goto(url)
  await page.getByRole('button', { name: /התגים שלי/ }).click()
  await shot('v2-11-badges')
  step('workout & badges screens')
  await page.goto(url)
  await page.getByRole('button', { name: /להורים/ }).click()
  await gate()
  await page.setViewportSize({ width: 390, height: 1500 })
  await shot('v2-12-parents')
  step('parents')
  await browser.close()
})().catch((e) => {
  console.error('FAILED', e.message)
  process.exit(1)
})
