import { useLayoutEffect } from 'react'

/**
 * Signed-in pages (app and admin) wear the "care" skin: `data-skin` on <html>, so sheets and dialogs
 * that portal to <body> get it too. The public site keeps its own palette.
 */
export function useAppSkin(): void {
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.skin = 'care'
    return () => {
      delete root.dataset.skin
    }
  }, [])
}
