import { BellOff, Share, SquarePlus } from 'lucide-react'
import { Card } from '~/components/ui/Card'
import { useT } from '~/i18n/context'
import type { PushState } from '~/lib/push'

/** Shown where reminders are set up: iPhone install steps, blocked notifications, unsupported browsers (01 §8). */
export function PushNotice({ state }: { state: PushState }) {
  const t = useT()
  if (state === 'ios-install')
    return (
      <Card tone="tinted" className="space-y-2 p-4" data-testid="ios-install-guide">
        <p className="font-semibold">{t('reminders.ios.title')}</p>
        <ol className="space-y-1.5 text-ink">
          <li className="flex items-center gap-2">
            <Share size={18} aria-hidden className="shrink-0 text-primary" />
            {t('reminders.ios.step1')}
          </li>
          <li className="flex items-center gap-2">
            <SquarePlus size={18} aria-hidden className="shrink-0 text-primary" />
            {t('reminders.ios.step2')}
          </li>
          <li>{t('reminders.ios.step3')}</li>
        </ol>
      </Card>
    )
  if (state === 'denied' || state === 'unsupported')
    return (
      <Card tone="warning" className="flex items-start gap-2 p-4">
        <BellOff size={20} aria-hidden className="mt-0.5 shrink-0 text-amber" />
        <p>{state === 'denied' ? t('reminders.push.denied') : t('reminders.push.unsupported')}</p>
      </Card>
    )
  return null
}
