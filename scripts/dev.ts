/** `bun run dev`: dev services (docker) + api (watch) + worker + web (vite HMR). */

import { join } from 'node:path'
import { spawn } from 'bun'
import { ROOT, run, waitFor } from './lib/stack'

const env = {
  ...process.env,
  NODE_ENV: 'development',
  DATABASE_URL: process.env.DATABASE_URL ?? 'postgres://jotno:jotno@localhost:55432/jotno',
  S3_ENDPOINT: process.env.S3_ENDPOINT ?? 'http://localhost:59000',
  SMTP_URL: process.env.SMTP_URL ?? 'smtp://localhost:51025',
  APP_URL: process.env.APP_URL ?? 'http://localhost:3000',
  AI_PROVIDER: process.env.AI_PROVIDER ?? 'fake',
  PUSH_MODE: process.env.PUSH_MODE ?? 'sink',
}
if ((await run(['docker', 'compose', '-f', 'infra/docker-compose.dev.yml', 'up', '-d', '--wait'])) !== 0)
  process.exit(1)
const { runMigrations } = await import('../packages/db/src/migrate')
await runMigrations(env.DATABASE_URL)
await run(['bun', 'run', 'src/seed-reference.ts'], { cwd: join(ROOT, 'packages/db'), env })
const procs = [
  spawn(['bun', '--watch', 'src/index.ts'], { cwd: join(ROOT, 'apps/api'), env, stdout: 'inherit', stderr: 'inherit' }),
  spawn(['bun', '--watch', 'src/worker.ts'], {
    cwd: join(ROOT, 'apps/api'),
    env,
    stdout: 'inherit',
    stderr: 'inherit',
  }),
]
await waitFor('http://localhost:3001/api/health')
procs.push(
  spawn(['bunx', '--bun', 'vite', 'dev', '--port', '3000'], {
    cwd: join(ROOT, 'apps/web'),
    env,
    stdout: 'inherit',
    stderr: 'inherit',
  }),
)
console.log('Jotno dev: http://localhost:3000  (mail: http://localhost:58025)')
process.on('SIGINT', () => {
  for (const p of procs) p.kill()
  process.exit(0)
})
await Promise.all(procs.map((p) => p.exited))
