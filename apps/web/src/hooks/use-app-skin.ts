import { useLayoutEffect } from 'react'

/**
 * Signed-in pages (app and admin) wear the "care" skin: `data-skin` on <html>, so sheets and dialogs
 * that portal to <body> get it too. Desktop uses the landing palette; mobile keeps the care palette.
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
