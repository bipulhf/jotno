import { Bell, FileText, Pill, TestTube } from 'lucide-react'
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
