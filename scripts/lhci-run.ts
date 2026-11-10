/**
 * `bun run lhci`: start the test stack and run Lighthouse CI (mobile) with Playwright's Chromium.
 * Seeds `with_sharing` so the public share and emergency pages (fixed demo tokens) are measured too.
 * Authenticated URLs get a session cookie via `scripts/lhci-auth.cjs` (puppeteer script).
 */
import { chromium } from '@playwright/test'
import { buildWeb, ROOT, run, startStack, testServicesUp } from './lib/stack'

const args = process.argv.slice(2)
await testServicesUp()
if (!args.includes('--no-build')) await buildWeb()
const stop = await startStack()
try {
  await fetch('http://localhost:3100/api/__test/reset', { method: 'POST' })
  await fetch('http://localhost:3100/api/__test/seed', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ scenario: process.env.LHCI_SCENARIO ?? 'with_sharing' }),
  })
  const cli = (sub: string[]) =>
    run(['node', 'node_modules/@lhci/cli/src/cli.js', ...sub], {
      cwd: ROOT,
      env: { CHROME_PATH: chromium.executablePath() },
    })
  // 1. public pages (landing, login, share, emergency) without a session
  let code = await cli(['collect'])
  // 2. the signed-in app (02 §9: app routes ≥ 85), with the owner's session cookie
  if (code === 0) {
    const login = await fetch('http://localhost:3100/api/v1/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-jotno': '1', origin: 'http://localhost:3100' },
      body: JSON.stringify({ phone: '01711000001', password: 'test-pass-1234' }),
    })
    const sid = /jt_sid=([^;]+)/.exec(login.headers.get('set-cookie') ?? '')?.[1]
    if (!sid) throw new Error('lhci: login failed')
    code = await cli([
      'collect',
      '--additive',
      '--url=http://localhost:3100/app',
      '--url=http://localhost:3100/app/records',
      `--settings.extraHeaders=${JSON.stringify({ Cookie: `jt_sid=${sid}; jt_lang=bn` })}`,
    ])
  }
  if (code === 0) code = await cli(['assert'])
  await cli(['upload'])
  process.exitCode = code
  const manifest = JSON.parse(await Bun.file(`${ROOT}/.lighthouseci/manifest.json`).text()) as {
    url: string
    summary: Record<string, number>
  }[]
  for (const m of manifest) console.log(`LHCI ${m.url} ${JSON.stringify(m.summary)}`)
} finally {
  stop()
}
