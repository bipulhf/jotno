/** Shared helpers for scripts that start the test stack (e2e, ux-shots, lhci). */

import { join } from 'node:path'
import { type Subprocess, spawn } from 'bun'

export const ROOT = join(import.meta.dir, '../..')
export const E2E_WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3100)
export const E2E_API_PORT = Number(process.env.E2E_API_PORT ?? 3101)
export const E2E_BASE_URL = `http://localhost:${E2E_WEB_PORT}`

export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  TEST_ROUTES: '1',
  APP_URL: E2E_BASE_URL,
  API_PORT: String(E2E_API_PORT),
  DATABASE_URL: `postgres://jotno:jotno@localhost:${process.env.JOTNO_TEST_PG_PORT ?? '55433'}/jotno_test`,
  S3_ENDPOINT: `http://localhost:${process.env.JOTNO_TEST_S3_PORT ?? '59100'}`,
  S3_BUCKET: 'jotno',
  SMTP_URL: `smtp://localhost:${process.env.JOTNO_TEST_SMTP_PORT ?? '51125'}`,
  MAILPIT_API_URL: `http://localhost:${process.env.JOTNO_TEST_MAIL_UI_PORT ?? '58125'}`,
  AI_PROVIDER: 'fake',
  PUSH_MODE: 'sink',
  LOG_LEVEL: process.env.LOG_LEVEL ?? 'warn',
  FIXTURES_DIR: join(ROOT, 'e2e/fixtures'),
}

export async function run(cmd: string[], opts: { cwd?: string; env?: Record<string, string> } = {}): Promise<number> {
  const p = spawn(cmd, {
    cwd: opts.cwd ?? ROOT,
    env: { ...process.env, ...opts.env },
    stdout: 'inherit',
    stderr: 'inherit',
  })
  return p.exited
}

export async function testServicesUp(): Promise<void> {
  const code = await run(['docker', 'compose', '-f', 'infra/docker-compose.test.yml', 'up', '-d', '--wait'])
  if (code !== 0) throw new Error('docker compose (test) failed')
}

export async function waitFor(url: string, timeoutMs = 60_000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url)
      if (r.ok) return
    } catch {
      /* not up yet */
    }
    await Bun.sleep(300)
  }
  throw new Error(`timed out waiting for ${url}`)
}

export async function buildWeb(): Promise<void> {
  const code = await run(['bun', 'run', 'build'], {
    cwd: join(ROOT, 'apps/web'),
    env: { VITE_DEV_UI: '1', VITE_I18N_STRICT: '1' },
  })
  if (code !== 0) throw new Error('web build failed')
}

/** Start api + web (production build) against the test services. Returns a stop function. */
export async function startStack(): Promise<() => void> {
  const { runMigrations } = await import('../../packages/db/src/migrate')
  await runMigrations(TEST_ENV.DATABASE_URL as string)
  const procs: Subprocess[] = []
  procs.push(
    spawn(['bun', 'run', 'src/index.ts'], {
      cwd: join(ROOT, 'apps/api'),
      env: { ...process.env, ...TEST_ENV },
      stdout: 'inherit',
      stderr: 'inherit',
    }),
  )
  await waitFor(`http://localhost:${E2E_API_PORT}/api/health`)
  procs.push(
    spawn(['bun', 'run', 'server.ts'], {
      cwd: join(ROOT, 'apps/web'),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        WEB_PORT: String(E2E_WEB_PORT),
        API_PROXY_URL: `http://localhost:${E2E_API_PORT}`,
        S3_PUBLIC_ENDPOINT: TEST_ENV.S3_ENDPOINT as string,
      },
      stdout: 'inherit',
      stderr: 'inherit',
    }),
  )
  await waitFor(`${E2E_BASE_URL}/api/health`)
  return () => {
    for (const p of procs) p.kill()
  }
}
