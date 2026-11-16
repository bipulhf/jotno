import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { useRef } from 'react'
import { AppLockSheet } from '../lock/AppLockSheet'
import { ChangePasswordSheet } from './ChangePasswordSheet'
import { SessionsSheet } from './SessionsSheet'

export const SETTINGS_SHEETS = ['lock', 'sessions', 'password'] as const
export type SettingsSheet = (typeof SETTINGS_SHEETS)[number]

/**
 * Open/close a settings sheet through the address (`?sheet=lock`), so the phone's back button
 * closes it and old page links (/app/settings/lock) land on the same sheet.
 */
export function useSettingsSheet() {
  const navigate = useNavigate()
  const router = useRouter()
  const { sheet } = useSearch({ from: '/app/settings/' })
  const pushed = useRef(false)
  const open = (s: SettingsSheet) => {
    pushed.current = true
    void navigate({ to: '/app/settings', search: (prev) => ({ ...prev, sheet: s }) })
  }
  const close = () => {
    if (pushed.current) {
      pushed.current = false
      router.history.back()
    } else void navigate({ to: '/app/settings', search: ({ sheet: _sheet, ...rest }) => rest, replace: true })
  }
  return { sheet, open, close }
}

export function SettingsSheets({ sheet, close }: { sheet: SettingsSheet | undefined; close: () => void }) {
  const change = (o: boolean) => {
    if (!o) close()
  }
  return (
    <>
      <AppLockSheet open={sheet === 'lock'} onOpenChange={change} />
      <SessionsSheet open={sheet === 'sessions'} onOpenChange={change} />
      <ChangePasswordSheet open={sheet === 'password'} onOpenChange={change} />
    </>
  )
}
