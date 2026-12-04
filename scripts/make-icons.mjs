// Erzeugt die App-Icons (roter 家-Stempel) als PNG mit Playwright/Chromium.
// Aufruf: npm run icons
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright') // vorinstalliert oder per npm i -D playwright
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve } from 'node:path'
import { writeFileSync } from 'node:fs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fontCss = pathToFileURL(resolve(root, 'node_modules/@fontsource/zen-kaku-gothic-new/japanese-700.css')).href
const RED = '#c4301c'

// full: randlos (Apple, maskable) · seal: abgerundeter Stempel auf transparentem Grund
const html = (size, mode) => `<!doctype html><html><head><link rel="stylesheet" href="${fontCss}">
<style>html,body{margin:0;width:${size}px;height:${size}px;background:transparent}
.s{position:absolute;display:grid;place-items:center;background:${RED};color:#fff;font-family:"Zen Kaku Gothic New";font-weight:700}
.full{inset:0}.full span{font-size:${size * (mode === 'mask' ? 0.46 : 0.56)}px;transform:rotate(-4deg);line-height:1}
.seal{inset:${size * 0.06}px;border-radius:${size * 0.16}px;transform:rotate(-4deg)}.seal span{font-size:${size * 0.52}px;line-height:1}
</style></head><body><div class="s ${mode === 'seal' ? 'seal' : 'full'}"><span>家</span></div></body></html>`

const targets = [
  ['public/apple-touch-icon.png', 180, 'full'],
  ['public/pwa-192.png', 192, 'seal'],
  ['public/pwa-512.png', 512, 'seal'],
  ['public/pwa-maskable-512.png', 512, 'mask'],
]
const browser = await chromium.launch()
for (const [file, size, mode] of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(html(size, mode), { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const ok = await page.evaluate(() => document.fonts.check('700 40px "Zen Kaku Gothic New"', '家'))
  if (!ok) throw new Error('Schrift für 家 nicht geladen')
  writeFileSync(resolve(root, file), await page.screenshot({ omitBackground: mode === 'seal' }))
  await page.close()
  console.log('✓', file)
}
await browser.close()
