import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '~/features/settings/SettingsPage'
import { SETTINGS_SHEETS, type SettingsSheet } from '~/features/settings/SettingsSheets'

export const Route = createFileRoute('/app/settings/')({
  validateSearch: (s: Record<string, unknown>): { sheet?: SettingsSheet } =>
    SETTINGS_SHEETS.includes(s.sheet as SettingsSheet) ? { sheet: s.sheet as SettingsSheet } : {},
  component: SettingsPage,
})
