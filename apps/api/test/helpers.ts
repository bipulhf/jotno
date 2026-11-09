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

export const FIXTURE_DOCS = `${import.meta.dir}/../../../e2e/fixtures/docs`

/** Full upload: init → PUT bytes to presigned URLs → complete. Returns record ids. */
export async function uploadFiles(
  c: Client,
  memberId: string,
  files: { name: string; bytes: Uint8Array; mime: string }[],
  opts: { grouping?: 'one' | 'separate'; typeHint?: string | null; enhanced?: boolean } = {},
): Promise<string[]> {
  const init = await c.post<{ records: { recordId: string; files: { name: string; putUrl: string }[] }[] }>(
    '/api/v1/uploads/init',
    {
      memberId,
      grouping: opts.grouping ?? 'one',
      typeHint: opts.typeHint ?? null,
      enhanced: opts.enhanced ?? true,
      files: files.map((f) => ({ name: f.name, size: f.bytes.length, mime: f.mime })),
    },
  )
  if (init.status !== 201) throw new Error(`init failed ${init.status} ${JSON.stringify(init.body)}`)
  for (const rec of init.body.records) {
    for (const f of rec.files) {
      const src = files.find((x) => x.name === f.name)
      if (!src) throw new Error('missing file')
      const put = await fetch(f.putUrl, {
        method: 'PUT',
        body: new Blob([src.bytes as BlobPart]),
        headers: { 'content-type': src.mime },
      })
      if (!put.ok) throw new Error(`PUT failed ${put.status} ${await put.text()}`)
    }
  }
  const ids = init.body.records.map((r) => r.recordId)
  const done = await c.post('/api/v1/uploads/complete', { recordIds: ids })
  if (done.status !== 200) throw new Error(`complete failed ${done.status} ${JSON.stringify(done.body)}`)
  return ids
}

export async function fixture(name: string): Promise<Uint8Array> {
  return new Uint8Array(await Bun.file(`${FIXTURE_DOCS}/${name}`).arrayBuffer())
}

export const runJobs = () => new Client().post<{ done: number; failed: number }>('/api/__test/run-jobs')
