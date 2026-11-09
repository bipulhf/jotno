/** Long-running test stack used by Playwright's webServer (api + web prod build). */
import { startStack } from './lib/stack'

const stop = await startStack()
console.log('e2e stack ready')
const shutdown = () => {
  stop()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
await new Promise(() => {})
