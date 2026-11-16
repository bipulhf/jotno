import { createFileRoute } from '@tanstack/react-router'
import { SettingsPage } from '~/features/settings/SettingsPage'
import { SETTINGS_SHEETS, type SettingsSheet } from '~/features/settings/SettingsSheets'
import { SETTINGS_SECTIONS, type SettingsSectionKey } from '~/features/settings/settings-sections'

export const Route = createFileRoute('/app/settings/')({
  validateSearch: (s: Record<string, unknown>): { sheet?: SettingsSheet; section?: SettingsSectionKey } => ({
    ...(SETTINGS_SHEETS.includes(s.sheet as SettingsSheet) ? { sheet: s.sheet as SettingsSheet } : {}),
    ...(SETTINGS_SECTIONS.includes(s.section as SettingsSectionKey)
      ? { section: s.section as SettingsSectionKey }
      : {}),
  }),
  component: SettingsPage,
})
