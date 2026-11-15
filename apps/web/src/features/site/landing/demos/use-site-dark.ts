import { useEffect, useState } from 'react'

/** Whether the site is in its dark theme (`data-theme` on <html>), following changes, for a phone frame's status bar. */
export function useSiteDark(): boolean {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const read = () => setDark(root.dataset.theme === 'dark')
    read()
    const mo = new MutationObserver(read)
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => mo.disconnect()
  }, [])
  return dark
}
