/**
 * Generate synthetic fixture documents (fake names only) and the fake-extractor JSON for each.
 * Run: bun run fixtures   → e2e/fixtures/docs/*, e2e/fixtures/extractions/*.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { FIXTURES } from '../e2e/fixtures/catalog'
import { ExtractionResult } from '../packages/ai/src/extraction/schema'

const root = join(import.meta.dir, '..')
const docsDir = join(root, 'e2e/fixtures/docs')
const exDir = join(root, 'e2e/fixtures/extractions')
mkdirSync(docsDir, { recursive: true })
mkdirSync(exDir, { recursive: true })

const font = (p: string) => `data:font/woff2;base64,${readFileSync(join(root, p)).toString('base64')}`
const fontsCss = `
@font-face{font-family:Hand;src:url(${font('node_modules/@fontsource/kalam/files/kalam-latin-400-normal.woff2')})}
@font-face{font-family:Hand;src:url(${font('node_modules/@fontsource/galada/files/galada-bengali-400-normal.woff2')});unicode-range:U+0980-09FF}
@font-face{font-family:Print;src:url(${font('apps/web/public/fonts/hanken-grotesk-latin.woff2')})}
@font-face{font-family:Print;src:url(${font('apps/web/public/fonts/solaimanlipi-bengali-400.woff2')});unicode-range:U+0980-09FF}`

const css = (style: string) => `${fontsCss}
*{box-sizing:border-box}body{margin:0;background:#fbfaf6;color:#1d1d1d;font:26px/1.45 Print}
.page{width:1000px;min-height:1414px;padding:56px 64px;position:relative;page-break-after:always;background:#fbfaf6}
.rxhead{display:flex;justify-content:space-between;border-bottom:3px solid #0b6672;padding-bottom:16px}
.rxhead h1{margin:0;font-size:38px;color:#0b6672}.rxhead p{margin:4px 0;font-size:22px}.right{text-align:right}
.patient{display:flex;justify-content:space-between;border-bottom:1px solid #999;padding:16px 0;font-size:24px}
.cols{display:flex;gap:32px;margin-top:24px}.cols aside{width:30%;border-right:1px solid #bbb;padding-right:16px;font-size:23px}
.cols section{flex:1}.rx{font-size:56px;font-family:serif}.fu{margin-top:40px;font-size:26px}
h2{color:#0b6672;margin:28px 0 10px}table{width:100%;border-collapse:collapse;font-size:24px}th,td{border-bottom:1px solid #bbb;padding:10px 8px;text-align:left}
.labhead h1{margin:0;color:#7a1f1f;font-size:36px}.labhead{border-bottom:3px double #7a1f1f;padding-bottom:12px}.pg{position:absolute;bottom:40px;right:64px;font-size:20px;color:#555}
${style === 'handwritten' ? '.cols section,.cols aside,.patient b{font-family:Hand;color:#1a2f8a;font-size:31px} .cols section ol{transform:rotate(-1.4deg)}' : ''}
${style === 'blurry' ? '.page{filter:blur(5px)}' : ''}`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1000, height: 1414 } })

for (const f of FIXTURES) {
  const html = `<!doctype html><meta charset="utf-8"><style>${css(f.style)}</style>${f.pages.map((p) => `<div class="page">${p}</div>`).join('')}`
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const out = join(docsDir, `${f.name}.${f.ext}`)
  if (f.ext === 'pdf') {
    await page.pdf({ path: out, width: '1000px', height: '1414px', printBackground: true })
  } else {
    await page
      .locator('.page')
      .first()
      .screenshot({ path: out, type: f.ext === 'png' ? 'png' : 'jpeg', ...(f.ext === 'jpg' ? { quality: 72 } : {}) })
  }
  if (f.extraction) {
    const parsed = ExtractionResult.parse(f.extraction)
    writeFileSync(join(exDir, `${f.name}.json`), `${JSON.stringify(parsed, null, 2)}\n`)
  }
  console.log(`✓ ${f.name}.${f.ext}`)
}
await browser.close()

// A file that claims to be a JPEG but is HTML (magic-byte validation test).
writeFileSync(join(docsDir, 'not-an-image.jpg'), '<html><script>alert(1)</script></html>')
console.log('fixtures written')
