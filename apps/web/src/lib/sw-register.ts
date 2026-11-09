import { toast } from 'sonner'

/** Register /sw.js and show a non-blocking "Update available — Refresh" toast when a new worker waits. */
export function registerServiceWorker(labels: { update: string; refresh: string }): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  if (import.meta.env.DEV) return
  const promptUpdate = (reg: ServiceWorkerRegistration) => {
    const waiting = reg.waiting
    if (!waiting || !navigator.serviceWorker.controller) return
    toast(labels.update, {
      id: 'sw-update',
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: labels.refresh,
        onClick: () => {
          navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
          waiting.postMessage({ type: 'SKIP_WAITING' })
        },
      },
    })
    document.documentElement.dataset.swUpdate = 'waiting'
  }
  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
      document.documentElement.dataset.sw = 'registered'
      promptUpdate(reg)
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed') promptUpdate(reg)
        })
      })
      // check for updates when the app comes back to the foreground
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update().catch(() => {})
      })
    } catch {
      document.documentElement.dataset.sw = 'failed'
    }
  }
  if (document.readyState === 'complete') void register()
  else window.addEventListener('load', () => void register(), { once: true })
}
