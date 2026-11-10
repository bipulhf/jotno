import { useEffect } from 'react'
import { AUTH_CHANNEL } from '~/lib/logout'

/**
 * Signed-in screens never show from memory once signed out: a page the browser restores from its
 * back/forward cache is loaded again (the session check sends a signed-out visitor to login), and a
 * logout in another tab closes this one too.
 */
export function useSignedInPage(): void {
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload()
    }
    window.addEventListener('pageshow', onShow)
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel(AUTH_CHANNEL)
      channel.onmessage = (m) => {
        if (m.data === 'logout') window.location.replace('/login')
      }
    } catch {
      /* old browser */
    }
    return () => {
      window.removeEventListener('pageshow', onShow)
      channel?.close()
    }
  }, [])
}
