import { formatDate, formatTime } from '@jotno/shared/format'
import type { PublicShareDto, PublicShareRecord } from '@jotno/shared/types/sharing'
import { Link } from '@tanstack/react-router'
import { Clock, Link2Off, Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Markdown } from '~/components/ui/Markdown'
import { RECORD_ICON, type RecordKind } from '~/components/ui/RecordCard'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useI18n } from '~/i18n/context'

function Header() {
  const { t } = useI18n()
  return (
    <header className="pt-safe mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 pt-3 pb-2 print:pt-0">
      <Link to="/" aria-label={t('app.name')} className="flex min-h-12 min-w-12 items-center gap-2">
        <img src="/icons/logo-96.webp" alt="" width={30} height={36} className="h-9 w-auto" />
        <span className="font-heading text-lg font-semibold text-heading">{t('app.name')}</span>
      </Link>
      <div className="flex shrink-0 items-center gap-1 print:hidden">
        <ThemeToggle />
        <LanguageToggle className="w-[140px]! shrink-0" />
      </div>
    </header>
  )
}

/** "This link has expired" — the same page for expired, revoked and unknown links (01 §9). */
export function ShareExpired() {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh bg-bg">
      <Header />
      <main id="main" className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 pt-16 pb-10 text-center">
        <span className="inline-flex size-16 items-center justify-center rounded-full bg-sunken text-ink-2">
          <Link2Off size={30} aria-hidden />
        </span>
        <h1 className="font-heading text-xl font-semibold">{t('share.public.expiredTitle')}</h1>
        <p className="text-ink-2">{t('share.public.expiredBody')}</p>
      </main>
    </div>
  )
}

/**
 * Pages load after the text (window load): a doctor on mobile data reads the summary first, and the
 * scans never hold up the first screen.
 */
function useAfterLoad(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (document.readyState === 'complete') return setReady(true)
    const on = () => setReady(true)
    window.addEventListener('load', on, { once: true })
    return () => window.removeEventListener('load', on)
  }, [])
  return ready
}

function RecordBlock({ r, token }: { r: PublicShareRecord; token: string }) {
  const { t, locale } = useI18n()
  const ready = useAfterLoad()
  const Icon = RECORD_ICON[(r.type in RECORD_ICON ? r.type : 'other') as RecordKind]
  return (
    <article className="space-y-3 rounded-card border border-line bg-surface p-4 break-inside-avoid-page print:border-ink-3">
      <header className="flex items-start gap-3">
        <Icon size={22} aria-hidden className="mt-0.5 shrink-0 text-primary" />
        <div className="min-w-0">
          <h3 className="font-semibold break-words">
            {t(`recordType.${r.type}`)}
            {r.title ? ` · ${r.title}` : ''}
          </h3>
          <p className="text-sm text-ink-2">
            {[
              r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate'),
              // the title already names the doctor on most prescriptions
              r.doctor && !r.title.includes(r.doctor.split(',')[0] ?? '') ? r.doctor : null,
              r.facility && !r.title.includes(r.facility) ? r.facility : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </header>
      {r.lines.length ? (
        <ul className="space-y-1 text-[0.9375rem]">
          {r.lines.map((l) => (
            <li key={l} className="break-words tabular">
              {l}
            </li>
          ))}
        </ul>
      ) : null}
      {r.files.map((f, i) => (
        <a
          key={f.id}
          href={`/api/v1/public/shares/${token}/files/${f.id}?variant=original`}
          target="_blank"
          rel="noreferrer"
          className="block overflow-hidden rounded-input border border-line bg-sunken"
        >
          {ready ? (
            <img
              src={`/api/v1/public/shares/${token}/files/${f.id}`}
              alt={t('share.public.page', { n: i + 1, title: t(`recordType.${r.type}`) })}
              loading="lazy"
              width={f.width ?? undefined}
              height={f.height ?? undefined}
              className="mx-auto h-auto max-h-[80vh] w-auto max-w-full print:max-h-none"
            />
          ) : (
            <span
              aria-hidden
              className="block w-full"
              style={{ aspectRatio: f.width && f.height ? `${f.width} / ${f.height}` : '3 / 4' }}
            />
          )}
        </a>
      ))}
    </article>
  )
}

/** Public share `/s/:token` (01 §9): no login, noindex, printable; summary first, then each record. */
export function PublicSharePage({ data, token }: { data: PublicShareDto; token: string }) {
  const { t, locale } = useI18n()
  if (data.status !== 'active') return <ShareExpired />
  const exp = new Date(data.expiresAt)
  return (
    <div className="min-h-dvh bg-bg print:bg-[transparent]">
      <Header />
      <main id="main" className="mx-auto max-w-3xl space-y-5 px-4 pb-12">
        <div className="space-y-1">
          <h1 className="font-heading text-xl font-semibold">{t('share.public.title', { name: data.memberName })}</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-ink-2">
            <span>{data.sharedBy ? t('share.public.sharedBy', { name: data.sharedBy }) : null}</span>
            <span className="inline-flex items-center gap-1">
              <Clock size={16} aria-hidden />
              {t('share.public.expires', {
                time: `${formatDate(exp, locale, 'dayMonth')}, ${formatTime(exp, locale)}`,
              })}
            </span>
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          className="print:hidden"
          icon={<Printer size={18} aria-hidden />}
          onClick={() => window.print()}
        >
          {t('share.public.print')}
        </Button>
        {data.summaryStatus === 'ready' && data.summaryMd ? (
          <section aria-labelledby="sum-h" className="rounded-card border border-tint-line bg-tint p-4" lang="en">
            <h2 id="sum-h" className="sr-only">
              {t('share.public.summary')}
            </h2>
            <Markdown source={data.summaryMd} />
            <p className="mt-3 text-sm text-ink-2">{t('share.public.summaryNote')}</p>
          </section>
        ) : data.summaryStatus === 'pending' ? (
          <p className="rounded-card bg-sunken p-4 text-ink-2">{t('share.public.summaryPending')}</p>
        ) : null}
        <section aria-labelledby="rec-h" className="space-y-3">
          <h2 id="rec-h" className="font-heading text-md font-semibold">
            {t('share.public.records', { n: data.records.length })}
          </h2>
          {data.records.map((r) => (
            <RecordBlock key={r.id} r={r} token={token} />
          ))}
        </section>
        <p className="text-sm text-ink-2">{t('share.public.disclaimer')}</p>
      </main>
    </div>
  )
}
