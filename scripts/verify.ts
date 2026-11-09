/**
 * The phase gate: typecheck + lint + contrast + unit + web + api + e2e (all Playwright projects).
 * `--lhci` also runs Lighthouse CI (enabled in the gate from phase 9). Extra args after `--e2e-args` go to Playwright.
 */
import { ROOT, run } from './lib/stack'

const args = process.argv.slice(2)
const steps: [string, string[]][] = [
  ['typecheck', ['bun', 'run', 'typecheck']],
  ['lint', ['bun', 'run', 'lint']],
  ['contrast', ['bun', 'run', 'contrast']],
  ['unit', ['bun', 'run', 'test:unit']],
  ['web', ['bun', 'run', 'test:web']],
  ['api', ['bun', 'run', 'test:api']],
  ['e2e', ['bun', 'run', 'test:e2e']],
]
if (args.includes('--lhci')) steps.push(['lhci', ['bun', 'run', 'lhci', '--', '--no-build']])

const results: { step: string; ok: boolean; secs: number }[] = []
for (const [name, cmd] of steps) {
  console.log(`\n━━━ verify: ${name} ━━━`)
  const t0 = performance.now()
  const code = await run(cmd, { cwd: ROOT })
  results.push({ step: name, ok: code === 0, secs: Math.round((performance.now() - t0) / 1000) })
  if (code !== 0) break
}
console.log('\n━━━ verify summary ━━━')
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.step} (${r.secs}s)`)
const ok = results.length === steps.length && results.every((r) => r.ok)
console.log(ok ? 'VERIFY PASSED' : 'VERIFY FAILED')
process.exit(ok ? 0 : 1)
