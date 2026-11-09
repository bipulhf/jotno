/**
 * `bun run test:e2e [-- playwright args]`: ensure test services, build the production web bundle,
 * then run Playwright (Node) — Playwright's webServer starts api + web.
 */
import { buildWeb, ROOT, run, testServicesUp } from './lib/stack'

const args = process.argv.slice(2)
const noBuild = args.includes('--no-build')
const pwArgs = args.filter((a) => a !== '--no-build')
await testServicesUp()
if (!noBuild) await buildWeb()
const code = await run(['node', 'node_modules/@playwright/test/cli.js', 'test', ...pwArgs], { cwd: ROOT })
process.exit(code)
