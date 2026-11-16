export const SETTINGS_SECTIONS = [
  'account',
  'plan',
  'appearance',
  'notifications',
  'privacy',
  'family',
  'admin',
  'about',
] as const
export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]
