import { createIsomorphicFn } from '@tanstack/react-start'
import { getRequestHeader } from '@tanstack/react-start/server'
import { DEFAULT_LOCALE, type Locale, readLocaleCookie } from './runtime'

/** Locale from the `jt_lang` cookie (server: request header; client: document.cookie). */
export const getInitialLocale = createIsomorphicFn()
  .server((): { locale: Locale; chosen: boolean } => {
    const fromCookie = readLocaleCookie(getRequestHeader('cookie'))
    return { locale: fromCookie ?? DEFAULT_LOCALE, chosen: fromCookie !== null }
  })
  .client((): { locale: Locale; chosen: boolean } => {
    const fromCookie = readLocaleCookie(document.cookie)
    return { locale: fromCookie ?? DEFAULT_LOCALE, chosen: fromCookie !== null }
  })
