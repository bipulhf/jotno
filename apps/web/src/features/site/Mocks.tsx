import { Bell, CalendarClock, FileText, Pill, Sparkles, TestTube } from 'lucide-react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

/** Small product illustrations built from markup (crisp at any size, follow the theme and language). */

export function PhoneMock({ className }: { className?: string }) {
  const t = useT()
  const members = ['all', 'ammu', 'abbu', 'nusrat', 'ayaan'] as const
  return (
    <div
      aria-hidden
      className={cn(
        'relative mx-auto w-[270px] rounded-[44px] border-[10px] border-ink bg-bg p-3 shadow-float md:w-[300px]',
        className,
      )}
    >
      <span className="absolute top-2 left-1/2 h-5 w-24 -translate-x-1/2 rounded-full bg-ink" />
      <div className="space-y-3 pt-6">
        <p className="font-heading text-md font-semibold text-ink">{t('site.mock.greeting')}</p>
        <div className="flex gap-2 overflow-hidden">
          {members.map((m, i) => (
            <span
              key={m}
              className={cn(
                'inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-semibold',
                i === 0 ? 'bg-primary text-on-primary' : 'bg-sunken text-ink-2',
              )}
            >
              {t(`site.mock.member.${m}`)}
            </span>
          ))}
        </div>
        <div className="rounded-card bg-sun p-3 text-on-accent">
          <p className="flex items-center gap-1.5 text-xs font-semibold">
            <Bell size={14} /> {t('site.mock.comingUp')}
          </p>
          <p className="mt-1 text-sm font-semibold">{t('site.mock.reminder')}</p>
        </div>
        {(
          [
            ['rx', FileText, 'bg-lilac'],
            ['lab', TestTube, 'bg-lime'],
            ['pharmacy', Pill, 'bg-peach'],
          ] as const
        ).map(([k, Icon, bg]) => (
          <div key={k} className="flex items-center gap-3 rounded-card border border-line bg-surface p-2.5">
            <span className={cn('inline-flex size-9 items-center justify-center rounded-xl text-on-accent', bg)}>
              <Icon size={16} />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">{t(`site.mock.record.${k}.title`)}</span>
              <span className="block truncate text-xs text-ink-2">{t(`site.mock.record.${k}.meta`)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ScanMock() {
  const t = useT()
  const rows = ['doctor', 'medicine', 'dose', 'followUp'] as const
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md">
      <div className="rounded-sheet bg-surface p-5 shadow-float">
        <p className="flex items-center gap-2 text-sm text-ink-2">
          <FileText size={16} /> {t('site.mock.scan.file')}
        </p>
        <p className="mt-1 font-heading text-lg font-semibold text-ink">{t('site.mock.scan.title')}</p>
        <dl className="mt-4 space-y-2.5">
          {rows.map((r, i) => (
            <div
              key={r}
              className="animate-enter flex items-center justify-between gap-3 rounded-xl bg-sunken px-3 py-2"
              style={{ '--i': i } as React.CSSProperties}
            >
              <dt className="text-sm text-ink-2">{t(`site.mock.scan.${r}.label`)}</dt>
              <dd className="text-sm font-semibold text-ink">{t(`site.mock.scan.${r}.value`)}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 flex items-center gap-2 rounded-full bg-violet-soft px-3 py-2 text-sm font-medium text-violet">
          <Sparkles size={16} /> {t('site.mock.scan.read')}
        </p>
      </div>
      <div className="animate-float absolute -top-6 -right-3 rounded-card bg-sun px-4 py-3 text-on-accent shadow-float md:-right-8">
        <p className="text-xs font-semibold">{t('site.mock.scan.badgeLabel')}</p>
        <p className="font-heading text-2xl font-bold">{t('site.mock.scan.badgeValue')}</p>
      </div>
    </div>
  )
}

export function TrendMock() {
  const t = useT()
  const bars = [62, 74, 58, 49, 41]
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md">
      <div className="rounded-sheet bg-surface p-5 shadow-float">
        <div className="flex items-center justify-between text-sm text-ink-2">
          <span>{t('site.mock.trend.member')}</span>
          <span>{t('site.mock.trend.count')}</span>
        </div>
        <p className="mt-1 font-heading text-lg font-semibold text-ink">{t('site.mock.trend.title')}</p>
        <div className="mt-5 flex h-36 items-end gap-3">
          {bars.map((h, i) => (
            <span
              key={h}
              className={cn('animate-enter flex-1 rounded-t-xl', i === bars.length - 1 ? 'bg-primary' : 'bg-lilac')}
              style={{ height: `${h + 30}%`, '--i': i } as React.CSSProperties}
            />
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-success-bg px-3 py-1 text-xs font-semibold text-success-ink">
            {t('site.mock.trend.down')}
          </span>
          <span className="rounded-full bg-amber-bg px-3 py-1 text-xs font-semibold text-amber">
            {t('site.mock.trend.check')}
          </span>
        </div>
      </div>
      <div className="animate-float absolute -top-6 -right-3 rounded-card bg-peach px-4 py-3 text-on-accent shadow-float md:top-auto md:right-auto md:-bottom-6 md:-left-8">
        <p className="font-heading text-2xl font-bold">{t('site.mock.trend.badgeValue')}</p>
        <p className="text-xs font-semibold">{t('site.mock.trend.badgeLabel')}</p>
      </div>
    </div>
  )
}

export function AskMock() {
  const t = useT()
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md space-y-3">
      <div className="animate-enter ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-primary px-4 py-3 text-on-primary shadow-soft">
        {t('site.mock.ask.q')}
      </div>
      <div
        className="animate-enter max-w-[90%] rounded-3xl rounded-bl-md bg-surface px-4 py-3 text-ink shadow-float"
        style={{ '--i': 2 } as React.CSSProperties}
      >
        <p>{t('site.mock.ask.a')}</p>
        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-violet-soft px-2.5 py-1 text-xs font-semibold text-violet">
          <FileText size={12} /> {t('site.mock.ask.source')}
        </span>
      </div>
      <div
        className="animate-enter ml-auto w-fit rounded-3xl rounded-br-md bg-primary px-4 py-3 text-on-primary shadow-soft"
        style={{ '--i': 4 } as React.CSSProperties}
      >
        {t('site.mock.ask.q2')}
      </div>
    </div>
  )
}

export function RemindMock() {
  const t = useT()
  const rows = [
    ['morning', 'sun', Pill],
    ['visit', 'lilac', CalendarClock],
    ['night', 'peach', Pill],
  ] as const
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md">
      <div className="space-y-2.5 rounded-sheet bg-surface p-5 shadow-float">
        <p className="font-heading text-lg font-semibold text-ink">{t('site.mock.remind.title')}</p>
        {rows.map(([k, tone, Icon], i) => (
          <div
            key={k}
            className="animate-enter flex items-center gap-3 rounded-card border border-line p-3"
            style={{ '--i': i } as React.CSSProperties}
          >
            <span
              className={cn(
                'inline-flex size-10 items-center justify-center rounded-xl text-on-accent',
                tone === 'sun' ? 'bg-sun' : tone === 'lilac' ? 'bg-lilac' : 'bg-peach',
              )}
            >
              <Icon size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{t(`site.mock.remind.${k}.title`)}</span>
              <span className="block text-xs text-ink-2">{t(`site.mock.remind.${k}.meta`)}</span>
            </span>
            <span className="inline-flex size-7 items-center justify-center rounded-full bg-sunken text-ink-2">
              <Bell size={14} />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}
