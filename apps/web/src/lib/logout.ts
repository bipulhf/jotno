import { api } from './api'
import { getQueryClient } from './query-client'

/** Sign out and wipe local data (query cache, offline caches). */
export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } catch {
    /* already signed out */
  }
  getQueryClient().clear()
  window.dispatchEvent(new Event('jt:logout'))
  navigator.serviceWorker?.controller?.postMessage({ type: 'WIPE' })
  window.location.assign('/login')
}
