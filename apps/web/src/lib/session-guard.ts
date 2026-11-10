import { redirect } from '@tanstack/react-router'
import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'

const SESSION_COOKIE = 'jt_sid'

/** Is this browser signed in? Server: the request's session cookie, checked with the API. Client: /me. */
const isSignedIn = createIsomorphicFn()
  .server(async (): Promise<boolean> => {
    const cookie = getRequestHeader('cookie') ?? ''
    if (!cookie.split(/;\s*/).some((c) => c.startsWith(`${SESSION_COOKIE}=`))) return false
    const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
    const base = env.API_INTERNAL_URL ?? env.API_PROXY_URL ?? 'http://localhost:3001'
    try {
      const res = await fetch(`${base}/api/v1/me`, { headers: { cookie, accept: 'application/json' } })
      return res.ok
    } catch {
      return false
    }
  })
  .client(async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/v1/me', { credentials: 'include', headers: { accept: 'application/json' } })
      return res.ok
    } catch {
      return false
    }
  })

/** Only back into the app or admin ("/app/records"), never anywhere else ("//evil.example"). */
const safeNext = (next: string | undefined) => (next && /^\/(app|admin)(\/|\?|$)/.test(next) ? next : '/app')

/** For login, sign-up and forgot-password: someone already signed in goes to the app (or where they were going). */
export async function guestOnly(next?: string): Promise<void> {
  if (await isSignedIn()) throw redirect({ href: safeNext(next), replace: true })
}
