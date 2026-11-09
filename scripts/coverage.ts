/**
 * Coverage gate (06 §9.2): packages/shared and apps/api/src/{authz,services} ≥ 85% lines.
 * Usage: bun run scripts/coverage.ts --phase N   → docs/coverage/phase-N.txt
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ROOT, run, testServicesUp } from './lib/stack'

const phaseIdx = process.argv.indexOf('--phase')
const phase = phaseIdx >= 0 ? process.argv[phaseIdx + 1] : 'adhoc'
await testServicesUp()
const code = await run(
  [
    'bun',
    'test',
    '--preload',
    './apps/api/test/preload.ts',
    '--timeout',
    '30000',
    '--coverage',
    '--coverage-reporter=lcov',
    '--coverage-dir=coverage',
    './packages',
    './apps/api/src',
    './apps/api/test',
  ],
  { cwd: ROOT },
)
if (code !== 0) {
  console.error('tests failed; coverage not computed')
  process.exit(code)
}

type FileCov = { file: string; found: number; hit: number }
const files: FileCov[] = []
let cur: FileCov | null = null
for (const line of readFileSync(join(ROOT, 'coverage/lcov.info'), 'utf8').split('\n')) {
  if (line.startsWith('SF:')) cur = { file: relative(ROOT, line.slice(3)), found: 0, hit: 0 }
  else if (line.startsWith('LF:') && cur) cur.found = Number(line.slice(3))
  else if (line.startsWith('LH:') && cur) cur.hit = Number(line.slice(3))
  else if (line === 'end_of_record' && cur) {
    files.push(cur)
    cur = null
  }
}

const groups: Record<string, (f: string) => boolean> = {
  'packages/shared': (f) => f.startsWith('packages/shared/src/') && !f.endsWith('.test.ts'),
  'apps/api/src/{authz,services}': (f) => /^apps\/api\/src\/(authz|services)\//.test(f) && !f.endsWith('.test.ts'),
}
const lines: string[] = [`Coverage — phase ${phase} — ${new Date().toISOString()}`, '']
let ok = true
for (const [name, pred] of Object.entries(groups)) {
  const fs = files.filter((f) => pred(f.file))
  const found = fs.reduce((a, f) => a + f.found, 0)
  const hit = fs.reduce((a, f) => a + f.hit, 0)
  const pct = found === 0 ? 100 : (hit / found) * 100
  if (pct < 85) ok = false
  lines.push(`${name}: ${pct.toFixed(1)}% lines (${hit}/${found}) ${pct >= 85 ? 'PASS' : 'FAIL'}`)
  for (const f of fs.sort((a, b) => a.file.localeCompare(b.file))) {
    lines.push(
      `  ${f.file.padEnd(70)} ${(f.found ? (f.hit / f.found) * 100 : 100).toFixed(1).padStart(6)}%  (${f.hit}/${f.found})`,
    )
  }
  lines.push('')
}
mkdirSync(join(ROOT, 'docs/coverage'), { recursive: true })
writeFileSync(join(ROOT, `docs/coverage/phase-${phase}.txt`), `${lines.join('\n')}\n`)
console.log(lines.join('\n'))
process.exit(ok ? 0 : 1)
