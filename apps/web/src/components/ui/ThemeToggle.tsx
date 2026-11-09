import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useT } from '~/i18n/context'
import { applyTheme, getThemePref, resolvedTheme } from '~/lib/theme'
import { IconButton } from './IconButton'

/** One-tap light/dark switch for pages without Settings (public pages). Stored per device. */
export function ThemeToggle() {
  const t = useT()
  const [dark, setDark] = useState(false)
  useEffect(() => setDark(resolvedTheme(getThemePref()) === 'dark'), [])
  return (
    <IconButton
      label={dark ? t('theme.switchToLight') : t('theme.switchToDark')}
      aria-pressed={dark}
      icon={dark ? <Sun size={22} aria-hidden /> : <Moon size={22} aria-hidden />}
      onClick={() => {
        const next = dark ? 'light' : 'dark'
        applyTheme(next)
        setDark(!dark)
      }}
    />
  )
}
