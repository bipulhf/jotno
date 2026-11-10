import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import { track } from '~/lib/analytics'
import type { Values } from './format-message'
import { type Locale, loadCatalog, translate, writeLocaleCookie } from './runtime'

type I18n = {
  locale: Locale
  t: (key: string, values?: Values) => string
  setLocale: (next: Locale) => Promise<void>
}

const I18nContext = createContext<I18n | null>(null)

export function I18nProvider({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale)

  const setLocale = useCallback(async (next: Locale) => {
    if (next !== document.documentElement.lang) track('language_changed', { language: next })
    await loadCatalog(next)
    writeLocaleCookie(next)
    document.documentElement.lang = next
    setLocaleState(next)
    window.dispatchEvent(new CustomEvent('jt:locale', { detail: next }))
  }, [])

  const value = useMemo<I18n>(
    () => ({ locale, t: (key, values) => translate(locale, key, values), setLocale }),
    [locale, setLocale],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n outside I18nProvider')
  return ctx
}

export function useT() {
  return useI18n().t
}
