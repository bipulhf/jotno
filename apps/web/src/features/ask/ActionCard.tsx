import { toBanglaDigits } from '@jotno/shared/digits'
import { formatClockTime, formatDate, formatTime } from '@jotno/shared/format'
import type { ChatActionDto } from '@jotno/shared/types/chat'
import { Bell, CircleCheck, CircleX, Copy, ExternalLink, Link2, ShieldAlert, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'

const ICON = { reminder: Bell, share_link: Link2, emergency_update: ShieldAlert, pharmacy_entry: ShoppingBag }
const TONE = { reminder: 'bg-sun', share_link: 'bg-lilac', emergency_update: 'bg-peach', pharmacy_entry: 'bg-lime' }

function Details({ a }: { a: ChatActionDto }) {
  const { t, locale } = useI18n()
  const p = a.preview
  const n = (x: string) => (locale === 'bn' ? toBanglaDigits(x) : x)
  const row = (k: string, v: string) => (
    <div key={k} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-1">
      <dt className="text-ink-2">{k}</dt>
      <dd className="font-medium text-ink">{v}</dd>
    </div>
  )
  const rows: [string, string][] = [[t('ask.action.member'), a.memberName]]
  if (p.kind === 'reminder') {
    rows.push([t('ask.action.title'), p.title])
    if (p.body) rows.push([t('ask.action.note'), p.body])
    rows.push([
      t('ask.action.when'),
      p.schedule.type === 'once'
        ? p.schedule.at.map((x) => `${formatDate(x, locale)} ${formatTime(new Date(x), locale)}`).join(', ')
        : t(`ask.action.every.${p.schedule.every}`, {
            time: formatClockTime(p.schedule.time, locale),
            start: formatDate(p.schedule.start, locale),
          }),
    ])
  } else if (p.kind === 'share_link') {
    rows.push([t('ask.action.records'), p.records.map((r) => r.title || t('ask.action.untitled')).join(', ')])
    rows.push([t('ask.action.expires'), t(`share.expiries.${p.expiresIn}`)])
  } else if (p.kind === 'emergency_update') {
    if (p.note !== undefined) rows.push([t('ask.action.note'), p.note ?? t('ask.action.cleared')])
    if (p.contacts) rows.push([t('ask.action.contacts'), p.contacts.map((c) => `${c.name} (${n(c.phone)})`).join(', ')])
    if (p.medicines !== undefined)
      rows.push([t('ask.action.medicines'), (p.medicines ?? []).join(', ') || t('ask.action.cleared')])
  } else {
    rows.push([t('ask.action.date'), formatDate(p.date, locale)])
    rows.push([t('ask.action.medicines'), p.medicines.join(', ')])
  }
  return <dl className="divide-y divide-line/70 text-sm">{rows.map(([k, v]) => row(k, v))}</dl>
}

/** A change the assistant prepared: nothing happens until the user taps Confirm. */
export function ActionCard({ action, onChange }: { action: ChatActionDto; onChange: (a: ChatActionDto) => void }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState<'confirm' | 'cancel' | null>(null)
  const Icon = ICON[action.kind]
  const decide = async (what: 'confirm' | 'cancel') => {
    setBusy(what)
    try {
      onChange(await api.post<ChatActionDto>(`/chat/actions/${action.id}/${what}`))
      if (what === 'confirm') toast.success(t(`ask.action.done.${action.kind}`))
    } catch (e) {
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(null)
    }
  }
  const url = action.result?.url
  return (
    <article
      aria-label={t(`ask.action.kind.${action.kind}`)}
      className={cn(
        'animate-pop overflow-hidden rounded-sheet border bg-surface',
        action.status === 'pending' ? 'border-line-strong/50 shadow-soft' : 'border-line',
      )}
    >
      <header className="flex items-center gap-3 border-b border-line/70 px-4 py-3">
        <span
          className={cn('inline-flex size-9 items-center justify-center rounded-xl text-on-accent', TONE[action.kind])}
        >
          <Icon size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{t(`ask.action.kind.${action.kind}`)}</span>
          <span className="block text-xs text-ink-2">{t(`ask.action.status.${action.status}`)}</span>
        </span>
        {action.status === 'confirmed' ? <CircleCheck size={22} aria-hidden className="text-success-ink" /> : null}
        {action.status === 'cancelled' ? <CircleX size={22} aria-hidden className="text-ink-3" /> : null}
      </header>
      <div className="px-4 py-2">
        <Details a={action} />
      </div>
      {action.status === 'pending' ? (
        <div className="flex flex-wrap gap-2 border-t border-line/70 px-4 py-3">
          <Button
            size="sm"
            loading={busy === 'confirm'}
            disabled={busy !== null}
            onClick={() => void decide('confirm')}
          >
            {t('ask.action.confirm')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={busy === 'cancel'}
            disabled={busy !== null}
            onClick={() => void decide('cancel')}
          >
            {t('ask.action.cancel')}
          </Button>
          <p className="w-full pt-1 text-xs text-ink-2">{t('ask.action.reviewNote')}</p>
        </div>
      ) : url ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-line/70 px-4 py-3">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-sunken"
          >
            <ExternalLink size={16} aria-hidden />
            {t('ask.action.openLink')}
          </a>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(url)
              toast.success(t('ask.action.copied'))
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary hover:bg-sunken"
          >
            <Copy size={16} aria-hidden />
            {t('ask.action.copyLink')}
          </button>
        </div>
      ) : null}
    </article>
  )
}
