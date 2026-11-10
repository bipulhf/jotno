/// <reference lib="webworker" />
// Jotno service worker. Built by scripts/build-sw.ts, which injects the precache manifest.
declare const self: ServiceWorkerGlobalScope
declare const __JT_PRECACHE__: string[]
declare const __JT_VERSION__: string

const SHELL_CACHE = `jt-shell-${__JT_VERSION__}`
const FILES_CACHE = 'jt-files-v1'
const FILES_LIMIT = 60
const APP_SHELL_URL = '/app'

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE)
      await cache.addAll(__JT_PRECACHE__)
      try {
        const shell = await fetch(APP_SHELL_URL, { credentials: 'same-origin' })
        if (shell.ok) await cache.put(APP_SHELL_URL, shell)
      } catch {
        /* offline during install: shell cached on next visit */
      }
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('jt-shell-') && k !== SHELL_CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  const data = event.data as { type?: string } | null
  if (data?.type === 'SKIP_WAITING') void self.skipWaiting()
  if (data?.type === 'WIPE') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys()
        await Promise.all(keys.filter((k) => !k.startsWith('jt-shell-')).map((k) => caches.delete(k)))
      })(),
    )
  }
})

function timeout<T>(ms: number): Promise<T> {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))
}

async function networkFirstNavigation(request: Request): Promise<Response> {
  const cache = await caches.open(SHELL_CACHE)
  try {
    const res = await Promise.race([fetch(request), timeout<Response>(3000)])
    if (res.ok && new URL(request.url).pathname === APP_SHELL_URL) await cache.put(APP_SHELL_URL, res.clone())
    return res
  } catch {
    const cached = await cache.match(APP_SHELL_URL)
    return cached ?? Response.error()
  }
}

/** File previews/thumbs: stored under a stable key `fileId:variant`, not the signed URL. */
async function cachedFile(request: Request, url: URL): Promise<Response> {
  const fileId = url.pathname.split('/')[4] ?? ''
  const variant = url.searchParams.get('variant') ?? 'preview'
  const key = new Request(`/__jt_file/${fileId}:${variant}`)
  const cache = await caches.open(FILES_CACHE)
  try {
    const res = await fetch(request)
    if (res.ok) {
      await cache.put(key, res.clone())
      const keys = await cache.keys()
      if (keys.length > FILES_LIMIT)
        await Promise.all(keys.slice(0, keys.length - FILES_LIMIT).map((k) => cache.delete(k)))
    }
    return res
  } catch {
    const hit = await cache.match(key)
    return hit ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith('/api/v1/files/') && url.pathname.endsWith('/raw')) {
    event.respondWith(cachedFile(req, url))
    return
  }
  if (url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate') {
    if (url.pathname === '/app' || url.pathname.startsWith('/app/')) event.respondWith(networkFirstNavigation(req))
    return
  }
  // precached static assets: cache-first
  event.respondWith(
    (async () => {
      const hit = await caches.match(req, { ignoreSearch: true })
      return hit ?? fetch(req)
    })(),
  )
})

self.addEventListener('push', (event) => {
  const data = (() => {
    try {
      return event.data?.json() as {
        title?: string
        body?: string
        url?: string
        tag?: string
        actions?: { action: string; title: string }[]
        data?: unknown
        snoozeToken?: string
      }
    } catch {
      return { title: 'Jotno', body: event.data?.text() ?? '' }
    }
  })()
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Jotno', {
      body: data.body ?? '',
      icon: '/icons/icon-192.png?v=2',
      badge: '/icons/badge-96.png?v=2',
      ...(data.tag ? { tag: data.tag } : {}),
      data: { url: data.url ?? '/app', extra: data.data ?? null, snoozeToken: data.snoozeToken ?? null },
      ...(data.actions ? { actions: data.actions } : {}),
    } as NotificationOptions),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = (event.notification.data ?? {}) as { url?: string; snoozeToken?: string | null }
  // "Snooze 15 min": the signed token in the payload works without an open page (03 §8)
  if (event.action === 'snooze' && data.snoozeToken) {
    event.waitUntil(
      fetch('/api/v1/reminders/snooze-by-token', {
        method: 'POST',
        headers: { 'x-jotno': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ token: data.snoozeToken }),
      }).then(() => undefined),
    )
    return
  }
  const target = new URL(data.url ?? '/app', self.location.origin).href
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const c of all) {
        if ('focus' in c) {
          await c.focus()
          if ('navigate' in c) await (c as WindowClient).navigate(target)
          return
        }
      }
      await self.clients.openWindow(target)
    })(),
  )
})
