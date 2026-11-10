import { forgetUser } from './analytics'
import { api } from './api'
import { wipeOffline } from './offline-store'
import { getQueryClient } from './query-client'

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
  await wipeOffline()
  const { removeLock } = await import('./app-lock')
  await removeLock()
  window.location.assign('/login')
}
