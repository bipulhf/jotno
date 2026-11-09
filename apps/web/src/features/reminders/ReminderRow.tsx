import type { MemberDto } from '@jotno/shared/types/api'
import type { ReminderDto } from '@jotno/shared/types/reminders'
import type { ReactNode } from 'react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { useI18n } from '~/i18n/context'
import { clockText } from './clock-text'

/**
 * One reminder (02 §6.12): time and whose it is on top, the title on its own full-width line,
 * then kind and who gets the notification — nothing squeezed beside a time column on a 320 px phone.
 */
export function ReminderRow({
  reminder: r,
  member,
  trailing,
  showRecipients = true,
}: {
  reminder: ReminderDto
  member: Pick<MemberDto, 'name' | 'colorIndex' | 'photoUrl'> | undefined
  trailing?: ReactNode
  showRecipients?: boolean
}) {
  const { t, locale } = useI18n()
  const meta = [
    r.kind === 'custom' ? null : t(`reminders.kind.${r.kind}`),
    showRecipients && r.recipients.length
      ? t('reminders.to', { names: r.recipients.map((x) => x.name).join(', ') })
      : null,
  ].filter(Boolean)
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      {member ? (
        <span className="pt-0.5">
          <MemberAvatar name={member.name} colorIndex={member.colorIndex} photoUrl={member.photoUrl} size={40} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-primary tabular">
          {[r.next ? clockText(new Date(r.next), locale) : null, member?.name].filter(Boolean).join(' · ')}
        </span>
        <span className="block font-semibold break-words">{r.title}</span>
        {meta.length ? <span className="block text-sm text-ink-2">{meta.join(' · ')}</span> : null}
      </span>
      {trailing}
    </li>
  )
}
