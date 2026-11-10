/**
 * Production web server (Bun): static client assets, the service worker, `/api` proxy (when no nginx),
 * and TanStack Start SSR for everything else.
 */
import { existsSync, statSync } from 'node:fs'
import { join, normalize } from 'node:path'

const port = Number(process.env.WEB_PORT ?? process.env.PORT ?? 3000)
const apiProxy = process.env.API_PROXY_URL ?? ''
const clientDir = join(import.meta.dir, 'dist/client')
const serverEntry = './dist/server/server.js'
const { default: handler } = (await import(serverEntry)) as {
  default: { fetch: (r: Request) => Promise<Response> }
}

function staticFile(pathname: string): string | null {
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '')
  const full = join(clientDir, safe)
  if (!full.startsWith(clientDir)) return null
  if (existsSync(full) && statSync(full).isFile()) return full
  return null
}

function cacheHeader(pathname: string): string {
  if (pathname === '/sw.js' || pathname === '/manifest.webmanifest') return 'no-cache'
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable'
  return 'public, max-age=604800'
}

async function proxy(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const target = `${apiProxy}${url.pathname}${url.search}`
  const headers = new Headers(req.headers)
  headers.set('x-forwarded-for', headers.get('x-forwarded-for') ?? '127.0.0.1')
  headers.set('x-forwarded-host', url.host)
  const init: RequestInit = { method: req.method, headers, redirect: 'manual' }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = req.body
    ;(init as { duplex?: string }).duplex = 'half'
  }
  return fetch(target, init)
}

const server = Bun.serve({
  port,
  idleTimeout: 120,
  async fetch(req) {
    const url = new URL(req.url)
    // Language choice without JavaScript: /lang/bn?next=/
    const lang = /^\/lang\/(bn|en)$/.exec(url.pathname)
    if (lang) {
      const next = url.searchParams.get('next') ?? '/'
      const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/'
      return new Response(null, {
        status: 302,
        headers: { Location: safeNext, 'Set-Cookie': `jt_lang=${lang[1]}; Path=/; Max-Age=31536000; SameSite=Lax` },
      })
    }
    if (url.pathname.startsWith('/api/')) {
      if (!apiProxy) return new Response('API not proxied', { status: 502 })
      return proxy(req)
    }
    const file = url.pathname !== '/' ? staticFile(url.pathname) : null
    if (file) {
      const headers: Record<string, string> = { 'Cache-Control': cacheHeader(url.pathname) }
      if (url.pathname === '/sw.js') headers['Service-Worker-Allowed'] = '/'
      if (url.pathname.endsWith('.webmanifest')) headers['Content-Type'] = 'application/manifest+json'
      return new Response(Bun.file(file), { headers })
    }
    const res = await handler.fetch(req)
    // public share / emergency pages: never indexed, never cached, no referrer (03 §10)
    if (/^\/(s|e)\//.test(url.pathname)) {
      const headers = new Headers(res.headers)
      headers.set('X-Robots-Tag', 'noindex, nofollow')
      headers.set('Cache-Control', 'no-store')
      headers.set('Referrer-Policy', 'no-referrer')
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
    }
    return res
  },
})
console.log(JSON.stringify({ level: 'info', msg: 'web listening', port: server.port, apiProxy: Boolean(apiProxy) }))
