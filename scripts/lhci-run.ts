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
  const code = await run(
    ['node', 'node_modules/@lhci/cli/src/cli.js', 'autorun', ...args.filter((a) => a !== '--no-build')],
    {
      cwd: ROOT,
      env: { CHROME_PATH: chromium.executablePath() },
    },
  )
  process.exitCode = code
  const manifest = JSON.parse(await Bun.file(`${ROOT}/.lighthouseci/manifest.json`).text()) as {
    url: string
    summary: Record<string, number>
  }[]
  for (const m of manifest) console.log(`LHCI ${m.url} ${JSON.stringify(m.summary)}`)
} finally {
  stop()
}
