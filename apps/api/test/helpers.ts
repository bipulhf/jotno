import { createApp } from '../src/app'
import { resetDatabase } from '../src/test-routes'

let app: ReturnType<typeof createApp> | null = null
export function getApp() {
  if (!app) app = createApp()
  return app
}

export const ORIGIN = process.env.APP_URL ?? 'http://localhost:3100'

export type Res<T = unknown> = { status: number; body: T; headers: Headers }

/** In-process HTTP client with a cookie jar and the CSRF headers the web app sends. */
export class Client {
  cookies = new Map<string, string>()
  constructor(public extraHeaders: Record<string, string> = {}) {}

  private cookieHeader(): string {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
  }

  private storeCookies(res: Response) {
    for (const sc of res.headers.getSetCookie()) {
      const [pair, ...attrs] = sc.split(';')
      const [name, ...rest] = (pair ?? '').split('=')
      if (!name) continue
      const value = rest.join('=')
      const expired = attrs.some((a) => /max-age=0/i.test(a.trim())) || value === ''
      if (expired) this.cookies.delete(name.trim())
      else this.cookies.set(name.trim(), value)
    }
  }

  async raw(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> {
    const h: Record<string, string> = { ...this.extraHeaders, ...headers }
    if (method !== 'GET' && method !== 'HEAD') {
      h['x-jotno'] ??= '1'
      h.origin ??= ORIGIN
    }
    if (this.cookies.size > 0) h.cookie = this.cookieHeader()
    let payload: BodyInit | undefined
    if (body !== undefined) {
      h['content-type'] ??= 'application/json'
      payload = JSON.stringify(body)
    }
    const res = await getApp().fetch(
      new Request(`http://localhost${path}`, { method, headers: h, body: payload ?? null }),
    )
    this.storeCookies(res)
    return res
  }

  async req<T = Record<string, unknown>>(
    method: string,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<Res<T>> {
    const res = await this.raw(method, path, body, headers)
    const text = await res.text()
    let parsed: unknown = text
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = text
    }
    return { status: res.status, body: parsed as T, headers: res.headers }
  }

  get<T = Record<string, unknown>>(path: string) {
    return this.req<T>('GET', path)
  }
  post<T = Record<string, unknown>>(path: string, body?: unknown, headers?: Record<string, string>) {
    return this.req<T>('POST', path, body ?? {}, headers)
  }
  patch<T = Record<string, unknown>>(path: string, body?: unknown) {
    return this.req<T>('PATCH', path, body ?? {})
  }
  put<T = Record<string, unknown>>(path: string, body?: unknown) {
    return this.req<T>('PUT', path, body ?? {})
  }
  delete<T = Record<string, unknown>>(path: string, body?: unknown) {
    return this.req<T>('DELETE', path, body)
  }
}

export async function resetAll(): Promise<void> {
  const c = new Client()
  const r = await c.post('/api/__test/reset')
  if (r.status !== 200) throw new Error(`reset failed: ${JSON.stringify(r.body)}`)
}

export { resetDatabase }

export const SEED_PASSWORD = 'test-pass-1234'

export type SeedMember = { memberId: string; userId: string | null; phone: string | null; name: string }
export type FamilyBasic = {
  familyId: string
  members: { bipul: SeedMember; nusrat: SeedMember; abbu: SeedMember; ammu: SeedMember; ayaan: SeedMember }
}
export type SecondFamily = { familyId: string; members: { karim: SeedMember; mitu: SeedMember } }

export async function seed<T>(scenario: string): Promise<T> {
  const r = await new Client().post<T>('/api/__test/seed', { scenario })
  if (r.status !== 200) throw new Error(`seed ${scenario} failed: ${JSON.stringify(r.body)}`)
  return r.body
}

export async function loginAs(
  phone: string,
  password = SEED_PASSWORD,
  headers: Record<string, string> = {},
): Promise<Client> {
  const c = new Client(headers)
  const r = await c.post('/api/v1/auth/login', { phone, password })
  if (r.status !== 200) throw new Error(`login ${phone} failed: ${r.status} ${JSON.stringify(r.body)}`)
  return c
}

export const errCode = (r: Res) => (r.body as { error?: { code?: string } }).error?.code

/** Fast authenticated client: inserts a session directly (no password hashing). */
export async function sessionClient(userId: string): Promise<Client> {
  const { createSession } = await import('../src/auth/session')
  const { token } = await createSession(userId, { remember: true, userAgent: 'matrix', ip: '127.0.0.1' })
  const c = new Client()
  c.cookies.set('jt_sid', token)
  return c
}
