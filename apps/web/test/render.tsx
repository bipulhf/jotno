import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { I18nProvider } from '../src/i18n/context'
import type { Locale } from '../src/i18n/runtime'

export function renderWithI18n(ui: ReactElement, locale: Locale = 'en') {
  return render(<I18nProvider initialLocale={locale}>{ui}</I18nProvider>)
}
