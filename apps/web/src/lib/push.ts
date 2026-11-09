import { api } from './api'

export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'granted' | 'default'

const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Where this device stands for reminders (01 §8): iPhone needs the app on the home screen first. */
export function pushState(): PushState {
  if (typeof window === 'undefined') return 'unsupported'
  if (isIos() && !isStandalone()) return 'ios-install'
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported'
  return Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'default'
}

function keyBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/**
 * Ask for permission (only from a user action, never on load) and register this device.
 * Returns the resulting state; a server without VAPID keys still records reminders (sent nowhere).
 */
export async function enablePush(): Promise<PushState> {
  const state = pushState()
  if (state === 'unsupported' || state === 'ios-install' || state === 'denied') return state
  const perm = state === 'granted' ? 'granted' : await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'default'
  const { key } = await api.get<{ key: string | null }>('/push/key')
  if (!key) return 'granted'
  const reg = await navigator.serviceWorker.ready
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource }))
  const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
  await api.post('/push/subscribe', { endpoint: json.endpoint, keys: json.keys })
  return 'granted'
}
