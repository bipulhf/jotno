import { type Env, loadEnv } from '@jotno/shared/env'

let cached: Env | null = null

export function env(): Env {
  if (!cached) cached = loadEnv()
  return cached
}

/** Tests may override env before the app is built. */
export function setEnvForTests(next: Env): void {
  cached = next
}
