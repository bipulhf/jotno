import { formatTaka } from '@jotno/shared/format'
import { useNavigate } from '@tanstack/react-router'
import { Bell, Stethoscope, Wallet } from 'lucide-react'
import { ListGroup, ListRowButton } from '~/components/ui/ListRow'
import { useI18n } from '~/i18n/context'
import { useSpending } from './queries'

/** Family tab sections (02 §6.8): Spending (this month) and Doctors & hospitals. */
export function FamilyHealthLinks() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const spending = useSpending({})
  return (
    <ListGroup title={t('health.family.section')}>
      <ListRowButton
        icon={<Wallet size={22} aria-hidden />}
        label={t('health.spend.title')}
        description={
          spending.data
            ? t('health.family.thisMonth', { amount: formatTaka(spending.data.thisMonth, locale) })
            : undefined
        }
        onClick={() => void navigate({ to: '/app/spending' })}
      />
      <ListRowButton
        icon={<Bell size={22} aria-hidden />}
        label={t('reminders.title')}
        onClick={() => void navigate({ to: '/app/reminders' })}
      />
      <ListRowButton
        icon={<Stethoscope size={22} aria-hidden />}
        label={t('health.dir.title')}
        onClick={() => void navigate({ to: '/app/directory' })}
      />
    </ListGroup>
  )
}
