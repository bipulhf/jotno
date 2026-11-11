import type { BugReportInput } from '@jotno/shared/schemas/feedback'
import { Info } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { OnlineButton } from '~/components/ui/OnlineButton'
import { Sheet } from '~/components/ui/Sheet'
import { TextArea } from '~/components/ui/TextArea'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'

/** Where the person was and on what device. Never anything from their records. */
function context(locale: 'bn' | 'en', error: string | null): BugReportInput['context'] {
  return {
    path: window.location.pathname.slice(0, 300),
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    locale,
    theme: document.documentElement.dataset.theme ?? 'light',
    online: navigator.onLine,
    standalone: window.matchMedia('(display-mode: standalone)').matches,
    error: error ? error.slice(0, 300) : null,
  }
}

/** "Report a problem": one box to describe it, and a plain note on what is sent with it. */
export function BugReportSheet({
  open,
  error,
  onOpenChange,
}: {
  open: boolean
  error: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { t, locale } = useI18n()
  const [message, setMessage] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

  const send = async () => {
    if (message.trim().length < 10) {
      setFieldError(t('errors.MESSAGE_TOO_SHORT'))
      return
    }
    setBusy(true)
    try {
      await api.post('/feedback/bugs', { message, context: context(locale, error) })
      toast.success(t('bug.sent'))
      setMessage('')
      setFieldError(undefined)
      onOpenChange(false)
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('bug.title')}
      description={t('bug.intro')}
      footer={
        <OnlineButton block loading={busy} loadingLabel={t('bug.sending')} onClick={() => void send()}>
          {t('bug.send')}
        </OnlineButton>
      }
    >
      <div className="space-y-4">
        <TextArea
          label={t('bug.label')}
          hint={t('bug.hint')}
          rows={5}
          maxLength={2000}
          value={message}
          error={fieldError}
          onChange={(e) => {
            setMessage(e.target.value)
            if (fieldError) setFieldError(undefined)
          }}
        />
        <div className="flex items-start gap-2.5 rounded-input bg-sunken px-3 py-3 text-sm text-ink-2">
          <Info size={18} aria-hidden className="mt-0.5 shrink-0" />
          <p>
            <span className="font-semibold text-ink">{t('bug.sentWith')}</span> {t('bug.sentWithBody')}
            {error ? ` ${t('bug.errorAttached')}` : ''}
          </p>
        </div>
      </div>
    </Sheet>
  )
}
