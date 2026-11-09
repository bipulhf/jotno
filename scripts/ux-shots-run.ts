/** `bun run ux:shots -- --phase N`: build, start the test stack, take screenshots, stop. */
import { buildWeb, ROOT, run, startStack, testServicesUp } from './lib/stack'

const args = process.argv.slice(2)
await testServicesUp()
if (!args.includes('--no-build')) await buildWeb()
const stop = await startStack()
try {
  const code = await run(['bun', 'run', 'scripts/ux-shots.ts', ...args.filter((a) => a !== '--no-build')], {
    cwd: ROOT,
  })
  process.exitCode = code
} finally {
  stop()
}
