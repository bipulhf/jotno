/** `bun run test:api`: API integration tests against the docker test services. */
import { ROOT, run, testServicesUp } from './lib/stack'

await testServicesUp()
const extra = process.argv.slice(2)
const code = await run(
  ['bun', 'test', '--preload', './apps/api/test/preload.ts', '--timeout', '30000', ...extra, './apps/api/test'],
  { cwd: ROOT },
)
process.exit(code)
