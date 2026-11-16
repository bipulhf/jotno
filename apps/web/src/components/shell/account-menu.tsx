import { useNavigate } from '@tanstack/react-router'
import { LogOut, Settings } from 'lucide-react'
import type { MenuItem } from '~/components/ui/OverflowMenu'
import { useI18n } from '~/i18n/context'
import { api } from '~/lib/api'
import { logout } from '~/lib/logout'

/** The account menu's items (Home's avatar on phones, the sidebar's account row on wider screens). */
export function useAccountMenuItems(): MenuItem[] {
  const { t, locale, setLocale } = useI18n()
  const navigate = useNavigate()
  return [
    {
      key: 'settings',
      label: t('nav.settings'),
      icon: <Settings size={20} aria-hidden />,
      onSelect: () => void navigate({ to: '/app/settings' }),
    },
    {
      key: 'lang',
      label: locale === 'bn' ? 'English' : 'বাংলা',
      icon: <span className="inline-flex w-5 justify-center font-semibold">{locale === 'bn' ? 'En' : 'বা'}</span>,
      onSelect: async () => {
        const next = locale === 'bn' ? 'en' : 'bn'
        await setLocale(next)
        await api.patch('/me', { locale: next }).catch(() => {})
      },
    },
    {
      key: 'logout',
      label: t('auth.logout'),
      icon: <LogOut size={20} aria-hidden />,
      onSelect: () => void logout(),
    },
  ]
}
