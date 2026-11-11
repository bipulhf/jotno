import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { IconButton } from '~/components/ui/IconButton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

type Rating = 'up' | 'down'

/** Thumbs up or down under an answer; tapping the chosen one again takes it back. Only the rating is kept. */
export function AnswerRating({
  threadId,
  messageId,
  value,
  onChange,
}: {
  threadId: string
  messageId: string
  value: Rating | null
  onChange: (rating: Rating | null) => void
}) {
  const { t } = useI18n()
  const [saving, setSaving] = useState(false)
  const rate = async (r: Rating) => {
    if (saving) return
    const next = value === r ? null : r
    const before = value
    onChange(next)
    setSaving(true)
    try {
      await api.put(`/chat/threads/${threadId}/messages/${messageId}/rating`, { rating: next })
    } catch (e) {
      onChange(before)
      toast.error(errorMessage(e, t))
    } finally {
      setSaving(false)
    }
  }
  const button = (r: Rating, label: string, Icon: typeof ThumbsUp) => (
    <IconButton
      label={label}
      aria-pressed={value === r}
      tone={value === r ? 'primary' : 'default'}
      onClick={() => void rate(r)}
      className={cn('size-11', value === r && 'bg-tint')}
      icon={<Icon size={18} aria-hidden fill={value === r ? 'currentColor' : 'none'} />}
    />
  )
  return (
    <div className="-ml-2.5 flex items-center gap-1" role="group" aria-label={t('ask.rate.label')}>
      {button('up', t('ask.rate.up'), ThumbsUp)}
      {button('down', t('ask.rate.down'), ThumbsDown)}
    </div>
  )
}
