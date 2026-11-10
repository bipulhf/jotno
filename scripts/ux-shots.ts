/**
 * Screenshot runner for the UX gate (06 §7). Assumes the e2e stack is running (E2E_BASE_URL).
 * Usage: bun run scripts/ux-shots.ts --phase 0 [--only name] [--widths 360]
 * Output: e2e/ux-shots/phase-N/<route>__<state>__<w>__<locale>__<theme>.png + index.html
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { SHOTS } from '../e2e/ux-shots/routes'
import { E2E_BASE_URL, ROOT } from './lib/stack'

const args = process.argv.slice(2)
const arg = (k: string) => {
  const i = args.indexOf(`--${k}`)
  return i >= 0 ? args[i + 1] : undefined
}
const phase = arg('phase') ?? 'adhoc'
const only = arg('only')
const widthFilter = arg('widths')?.split(',').map(Number)
const outDir = join(ROOT, 'e2e/ux-shots', `phase-${phase}`)
mkdirSync(outDir, { recursive: true })

const WIDTHS = [320, 360, 390, 768, 1366]
const LOCALES = ['bn', 'en'] as const
const base = E2E_BASE_URL

async function api(path: string, body: unknown = {}) {
  const r = await fetch(`${base}/api/__test/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`)
  return r.json()
}

const browser = await chromium.launch()
const made: { file: string; label: string }[] = []
let lastScenario = ''
let seedResult: Record<string, unknown> = {}

for (const shot of SHOTS.filter((s) => !only || only.split(',').includes(s.name))) {
  const scenario = shot.scenario ?? 'empty'
  if (scenario !== lastScenario || shot.loginAs) {
    await api('reset')
    seedResult = scenario !== 'empty' ? ((await api('seed', { scenario })) as Record<string, unknown>) : {}
    lastScenario = scenario
  }
  let path = typeof shot.path === 'function' ? shot.path(seedResult) : shot.path
  const widths = (shot.widths ?? WIDTHS).filter((w) => !widthFilter || widthFilter.includes(w))
  const variants: { w: number; locale: 'bn' | 'en'; theme: 'light' | 'dark' }[] = []
  for (const w of widths) for (const locale of LOCALES) variants.push({ w, locale, theme: 'light' })
  if (widths.includes(360)) for (const locale of LOCALES) variants.push({ w: 360, locale, theme: 'dark' })

  for (const [vi, v] of variants.entries()) {
    // `prepare` that changes data (e.g. confirming a draft) needs a fresh world per variant
    if (shot.reseed && vi > 0) {
      await api('reset')
      seedResult = (await api('seed', { scenario })) as Record<string, unknown>
      path = typeof shot.path === 'function' ? shot.path(seedResult) : shot.path
    }
    const height = v.w >= 1024 ? 860 : v.w >= 768 ? 1024 : 800
    const ctx = await browser.newContext({
      viewport: { width: v.w, height },
      deviceScaleFactor: 1,
      colorScheme: v.theme,
      isMobile: v.w < 768,
      hasTouch: v.w < 1024,
      serviceWorkers: 'block',
      reducedMotion: 'reduce',
      timezoneId: 'Asia/Dhaka',
    })
    if (!shot.noLangCookie) await ctx.addCookies([{ name: 'jt_lang', value: v.locale, url: base }])
    // light is the default; the dark variants are a saved choice on the device (and the account below)
    if (v.theme === 'dark') await ctx.addInitScript(() => localStorage.setItem('jt_theme', 'dark'))
    if (shot.loginAs) {
      const r = await ctx.request.post(`${base}/api/v1/auth/login`, {
        data: {
          phone: shot.loginAs,
          password: shot.loginPassword ?? 'test-pass-1234',
          remember: true,
        },
        headers: { 'x-jotno': '1', origin: base },
      })
      if (!r.ok()) throw new Error(`login failed for ${shot.loginAs}: ${r.status()}`)
      // account language and theme follow the variant (the app applies the account's choices after login)
      await ctx.request.patch(`${base}/api/v1/me`, {
        data: { locale: v.locale, theme: v.theme },
        headers: { 'x-jotno': '1', origin: base },
      })
    }
    const page = await ctx.newPage()
    await page.goto(`${base}${path}`, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    if (shot.prepare) {
      try {
        await shot.prepare(page)
      } catch (e) {
        await page.screenshot({ path: join(outDir, `FAILED-${shot.name}-${v.w}-${v.locale}-${v.theme}.png`) })
        throw new Error(
          `prepare failed for ${shot.name}/${shot.state} at ${v.w} ${v.locale} ${v.theme}: ${(e as Error).message.split('\n')[0]}`,
        )
      }
    }
    if (shot.keyboard) await page.setViewportSize({ width: v.w, height: height - 300 })
    await page.waitForTimeout(250)
    const file = `${shot.name}__${shot.state ?? 'default'}__${v.w}__${v.locale}__${v.theme}.png`
    await page.screenshot({ path: join(outDir, file), fullPage: shot.fullPage ?? false })
    made.push({ file, label: `${shot.name} · ${shot.state ?? 'default'} · ${v.w}px · ${v.locale} · ${v.theme}` })
    await ctx.close()
  }
  console.log(`✓ ${shot.name}${shot.state ? ` (${shot.state})` : ''}`)
}
await browser.close()

const html = `<!doctype html><meta charset="utf-8"><title>UX shots phase ${phase}</title>
<style>body{font-family:system-ui;margin:16px;background:#eee}figure{display:inline-block;margin:8px;vertical-align:top;background:#fff;padding:8px}img{max-width:420px;border:1px solid #ccc}figcaption{font-size:12px}</style>
${made.map((m) => `<figure><img loading="lazy" src="${m.file}"><figcaption>${m.label}</figcaption></figure>`).join('\n')}`
writeFileSync(join(outDir, 'index.html'), html)
console.log(`${made.length} screenshots → ${outDir}`)
