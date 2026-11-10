import { forgetUser } from './analytics'
import { api } from './api'
import { wipeOffline } from './offline-store'
import { getQueryClient } from './query-client'

export const AUTH_CHANNEL = 'jotno-auth'

/** Sign out and wipe local data (query cache, offline caches). */
export async function logout(): Promise<void> {
  try {
    await api.post('/auth/logout')
  } catch {
    /* already signed out */
  }
  forgetUser()
  getQueryClient().clear()
  window.dispatchEvent(new Event('jt:logout'))
  // other open tabs of the app leave too
  try {
    new BroadcastChannel(AUTH_CHANNEL).postMessage('logout')
  } catch {
    /* old browser */
  }
  await wipeOffline()
  const { removeLock } = await import('./app-lock')
  await removeLock()
  // replace, so Back doesn't land on the signed-in page that was just left
  window.location.replace('/login')
}
