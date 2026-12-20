// Renders public/favicon.svg into the PNG icons phones need. Run: node scripts/make-icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright') // the copy installed on this machine
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const browser = await chromium.launch()
const page = await browser.newPage()
async function render(size, file, { padding = 0, square = false } = {}) {
  await page.setViewportSize({ width: size, height: size })
  const inner = square ? svg.replace('rx="44"', 'rx="0"') : svg
  await page.setContent(
    `<html><body style="margin:0;background:${padding ? '#7cc8f5' : 'transparent'}">
      <div style="width:${size}px;height:${size}px;display:grid;place-items:center">
        <div style="width:${size - padding * 2}px;height:${size - padding * 2}px">${inner.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
      </div></body></html>`,
  )
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname, omitBackground: !padding })
}
await render(192, 'icon-192.png')
await render(512, 'icon-512.png')
await render(512, 'icon-512-maskable.png', { padding: 60, square: true })
await render(180, 'apple-touch-icon.png', { square: true })
await browser.close()
