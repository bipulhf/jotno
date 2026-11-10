import { track } from './analytics'

export type ThemePref = 'system' | 'light' | 'dark'
export type TextSize = 'default' | 'large'

const THEME_KEY = 'jt_theme'
const TEXT_KEY = 'jt_text_size'

/** Runs in <head> before paint: applies stored theme (light when none) + text size (no flash). */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_KEY}')||'light';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.dataset.theme=d?'dark':'light';r.dataset.themePref=t;var s=localStorage.getItem('${TEXT_KEY}');if(s==='large')r.dataset.textSize='large'}catch(e){}})()`

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode */
  }
}

export function getThemePref(): ThemePref {
  const v = safeGet(THEME_KEY)
  return v === 'light' || v === 'dark' || v === 'system' ? v : 'light'
}

export function resolvedTheme(pref: ThemePref): 'light' | 'dark' {
  if (pref !== 'system') return pref
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(pref: ThemePref): void {
  if (safeGet(THEME_KEY) !== pref) track('theme_changed', { theme: pref })
  safeSet(THEME_KEY, pref)
  const root = document.documentElement
  root.dataset.theme = resolvedTheme(pref)
  root.dataset.themePref = pref
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', root.dataset.theme === 'dark' ? '#141318' : '#FDFDFE')
}

export function getTextSize(): TextSize {
  return safeGet(TEXT_KEY) === 'large' ? 'large' : 'default'
}

export function applyTextSize(size: TextSize): void {
  safeSet(TEXT_KEY, size)
  if (size === 'large') document.documentElement.dataset.textSize = 'large'
  else delete document.documentElement.dataset.textSize
}

/** Follow OS changes while the preference is "system". */
export function watchSystemTheme(): () => void {
  const mql = window.matchMedia('(prefers-color-scheme: dark)')
  const on = () => {
    if (getThemePref() === 'system') applyTheme('system')
  }
  mql.addEventListener('change', on)
  return () => mql.removeEventListener('change', on)
}
