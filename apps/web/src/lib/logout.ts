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
  getQueryClient().clear()
  window.dispatchEvent(new Event('jt:logout'))
  await wipeOffline()
  const { removeLock } = await import('./app-lock')
  await removeLock()
  // other open tabs of the app leave too. Sent last: this tab's own listener (useSignedInPage)
  // hears it as well and navigates, which would cancel the wipe's module loads above.
  try {
    new BroadcastChannel(AUTH_CHANNEL).postMessage('logout')
  } catch {
    /* old browser */
  }
  // replace, so Back doesn't land on the signed-in page that was just left
  window.location.replace('/login')
}
