import { formatDate, formatTime } from '@jotno/shared/format'
import type { PublicShareDto, PublicShareRecord } from '@jotno/shared/types/sharing'
import { Link } from '@tanstack/react-router'
import { Clock, ExternalLink, FileStack, Link2Off, Printer, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { Logo } from '~/components/ui/Logo'
import { Markdown } from '~/components/ui/Markdown'
import { RECORD_ICON, type RecordKind } from '~/components/ui/RecordCard'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'

function Header() {
  const { t } = useI18n()
  return (
    <header className="pt-safe mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pt-3 pb-2 md:px-6 print:pt-0">
      <Link to="/" aria-label={t('app.name')} className="flex min-h-12 min-w-12 items-center gap-2">
        <Logo />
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

/** A lab line the record marked high, low or abnormal ("TG: 190 mg/dL (H) · ref < 150"). */
const OUT_OF_RANGE = /\((H|L|abnormal)\)/

function recordHeading(r: PublicShareRecord, t: (k: string) => string) {
  return `${t(`recordType.${r.type}`)}${r.title ? ` · ${r.title}` : ''}`
}

function RecordBlock({ r, token }: { r: PublicShareRecord; token: string }) {
  const { t, locale } = useI18n()
  const ready = useAfterLoad()
  const Icon = RECORD_ICON[(r.type in RECORD_ICON ? r.type : 'other') as RecordKind]
  const meta = [
    r.recordDate ? formatDate(r.recordDate, locale) : t('records.noDate'),
    // the title already names the doctor on most prescriptions
    r.doctor && !r.title.includes(r.doctor.split(',')[0] ?? '') ? r.doctor : null,
    r.facility && !r.title.includes(r.facility) ? r.facility : null,
  ].filter(Boolean)
  return (
    <article
      id={`rec-${r.id}`}
      className="scroll-mt-4 space-y-4 rounded-panel border border-line bg-surface p-4 break-inside-avoid-page md:p-5 print:border-ink-3"
    >
      <header className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-input bg-tint text-primary print:hidden">
          <Icon size={20} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold break-words text-ink md:text-md">{recordHeading(r, t)}</h3>
          <p className="text-sm text-ink-2">{meta.join(' · ')}</p>
        </div>
      </header>
      <div
        className={cn(
          'space-y-4',
          r.files.length > 0 &&
            r.lines.length > 0 &&
            'md:grid md:grid-cols-[minmax(0,1fr)_240px] md:gap-5 md:space-y-0 print:block',
        )}
      >
        {r.lines.length ? (
          <ul className="divide-y divide-line self-start overflow-hidden rounded-card border border-line">
            {r.lines.map((l) => {
              const flagged = OUT_OF_RANGE.test(l)
              return (
                <li
                  key={l}
                  className={cn(
                    'flex items-start gap-2 px-3 py-2 text-[0.9375rem] break-words tabular',
                    flagged ? 'bg-high-bg font-medium text-high' : 'text-ink',
                  )}
                >
                  {flagged ? <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-high" /> : null}
                  <span className="min-w-0">{l}</span>
                </li>
              )
            })}
          </ul>
        ) : null}
        {r.files.length ? (
          <div className="space-y-3">
            {r.files.map((f, i) => (
              <a
                key={f.id}
                href={`/api/v1/public/shares/${token}/files/${f.id}?variant=original`}
                target="_blank"
                rel="noreferrer"
                className="group block overflow-hidden rounded-card border border-line bg-sunken"
              >
                {ready ? (
                  <img
                    src={`/api/v1/public/shares/${token}/files/${f.id}`}
                    alt={t('share.public.page', { n: i + 1, title: t(`recordType.${r.type}`) })}
                    loading="lazy"
                    width={f.width ?? undefined}
                    height={f.height ?? undefined}
                    className={cn(
                      'mx-auto h-auto max-h-[70vh] w-auto max-w-full print:max-h-none',
                      r.lines.length > 0 && 'md:max-h-[340px]',
                    )}
                  />
                ) : (
                  <span
                    aria-hidden
                    className="block w-full"
                    style={{ aspectRatio: f.width && f.height ? `${f.width} / ${f.height}` : '3 / 4' }}
                  />
                )}
                <span className="flex min-h-11 items-center justify-center gap-1.5 border-t border-line bg-surface px-3 text-sm font-medium text-primary group-hover:underline print:hidden">
                  <ExternalLink size={16} aria-hidden />
                  {t('share.public.openFull')}
                </span>
              </a>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}

/** Public share `/s/:token` (01 §9): no login, noindex, printable; summary first, then each record. */
export function PublicSharePage({ data, token }: { data: PublicShareDto; token: string }) {
  const { t, locale } = useI18n()
  if (data.status !== 'active') return <ShareExpired />
  const exp = new Date(data.expiresAt)
  const hasSummary = data.summaryStatus === 'ready' && Boolean(data.summaryMd)
  return (
    <div className="min-h-dvh bg-bg print:bg-[transparent]">
      <Header />
      <main id="main" className="mx-auto max-w-5xl px-4 pb-12 md:px-6">
        <section className="flex flex-col gap-4 rounded-panel border border-line bg-surface p-5 md:flex-row md:items-center md:justify-between md:p-6 print:border-0 print:p-0">
          <div className="min-w-0 space-y-3">
            <h1 className="font-heading text-xl font-semibold text-heading md:text-2xl">
              {t('share.public.title', { name: data.memberName })}
            </h1>
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
              {data.sharedBy ? <span>{t('share.public.sharedBy', { name: data.sharedBy })}</span> : null}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 font-medium text-ink">
                <Clock size={15} aria-hidden />
                {t('share.public.expires', {
                  time: `${formatDate(exp, locale, 'dayMonth')}, ${formatTime(exp, locale)}`,
                })}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sunken px-3 py-1 font-medium text-ink">
                <FileStack size={15} aria-hidden />
                {t('share.public.records', { n: data.records.length })}
              </span>
            </p>
          </div>
          <Button
            variant="secondary"
            className="shrink-0 print:hidden"
            icon={<Printer size={18} aria-hidden />}
            onClick={() => window.print()}
          >
            {t('share.public.print')}
          </Button>
        </section>

        <div className="mt-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-8 print:block">
          {/* laptop: jump straight to any record */}
          <nav aria-label={t('share.public.onPage')} className="sticky top-4 hidden space-y-1 lg:block print:hidden">
            <p className="px-3 pb-1 text-sm font-semibold text-ink-2">{t('share.public.onPage')}</p>
            {hasSummary ? (
              <a
                href="#summary"
                className="flex min-h-10 items-center gap-2 rounded-input px-3 text-sm font-medium text-ink hover:bg-sunken"
              >
                <Sparkles size={16} aria-hidden className="shrink-0 text-primary" />
                {t('share.public.summary')}
              </a>
            ) : null}
            {data.records.map((r) => {
              const Icon = RECORD_ICON[(r.type in RECORD_ICON ? r.type : 'other') as RecordKind]
              return (
                <a
                  key={r.id}
                  href={`#rec-${r.id}`}
                  className="flex min-h-10 items-start gap-2 rounded-input px-3 py-2 text-sm hover:bg-sunken"
                >
                  <Icon size={16} aria-hidden className="mt-0.5 shrink-0 text-ink-2" />
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{t(`recordType.${r.type}`)}</span>
                    <span className="block text-ink-2">
                      {r.recordDate ? formatDate(r.recordDate, locale, 'short') : t('records.noDate')}
                    </span>
                  </span>
                </a>
              )
            })}
          </nav>

          <div className="min-w-0 space-y-6">
            {hasSummary ? (
              <section
                id="summary"
                aria-labelledby="sum-h"
                className="scroll-mt-4 rounded-panel border border-tint-line bg-tint p-5 md:p-6"
              >
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h2 id="sum-h" className="font-heading text-md font-semibold text-ink">
                    {t('share.public.summary')}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-xs font-medium text-primary">
                    <Sparkles size={13} aria-hidden />
                    {t('share.public.aiMade')}
                  </span>
                </div>
                <div lang="en">
                  <Markdown source={data.summaryMd ?? ''} />
                </div>
                <p className="mt-4 border-t border-tint-line pt-3 text-sm text-ink-2">
                  {t('share.public.summaryNote')}
                </p>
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
            <p className="rounded-card bg-sunken p-4 text-sm text-ink-2">{t('share.public.disclaimer')}</p>
          </div>
        </div>
      </main>
    </div>
  )
}
