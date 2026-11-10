import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Bell, CalendarClock, Link2, Pill, QrCode, Sparkles } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Eyebrow } from '../SectionHead'

function Card({
  className,
  title,
  body,
  children,
  i,
}: {
  className: string
  title: string
  body: string
  children?: ReactNode
  i: number
}) {
  return (
    <article
      className={cn(
        'reveal hover-lift group flex flex-col justify-between gap-6 overflow-hidden rounded-panel p-6 md:p-7',
        className,
      )}
      style={{ '--i': i } as CSSProperties}
    >
      <div className="space-y-2">
        <h3 className="text-xl leading-snug font-semibold tracking-tight">{title}</h3>
        <p className="max-w-md opacity-80">{body}</p>
      </div>
      {children}
    </article>
  )
}

const BARS = [46, 62, 54, 78, 58, 40]

/** Features as a grid of cards in different sizes, each with a small live illustration. */
export function Bento() {
  const t = useT()
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 md:px-6 md:py-28"
    >
      <div className="reveal flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-4">
          <Eyebrow>{t('site.nav.features')}</Eyebrow>
          <h2
            id="features-title"
            className="text-[2rem] leading-[1.15] font-semibold tracking-tight text-heading md:text-[2.75rem]"
          >
            {t('site.features.title')}
          </h2>
        </div>
        <p className="max-w-md text-md text-ink-2">{t('site.features.sub')}</p>
      </div>
      <div className="mt-12 grid gap-4 md:grid-cols-6">
        <Card
          i={0}
          className="bg-lilac text-on-accent md:col-span-4"
          title={t('site.panel.scan.title')}
          body={t('site.panel.scan.body')}
        >
          <div aria-hidden className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
            <div className="relative overflow-hidden rounded-2xl bg-surface p-4">
              <span className="block h-2.5 w-1/2 rounded-full bg-sunken" />
              <span className="mt-3 block h-2 w-5/6 rounded-full bg-sunken" />
              <span className="mt-2 block h-2 w-3/4 rounded-full bg-sunken" />
              <span className="mt-2 block h-2 w-2/3 rounded-full bg-sunken" />
              <span className="animate-scan absolute inset-x-3 h-0.5 rounded-full bg-violet" />
            </div>
            <div className="space-y-2">
              {(['doctor', 'medicine', 'dose'] as const).map((r) => (
                <div key={r} className="flex justify-between gap-2 rounded-xl bg-surface/90 px-3 py-2 text-sm">
                  <span className="text-ink-2">{t(`site.mock.scan.${r}.label`)}</span>
                  <span className="font-semibold text-ink">{t(`site.mock.scan.${r}.value`)}</span>
                </div>
              ))}
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                <Sparkles size={15} /> {t('site.mock.scan.read')}
              </p>
            </div>
          </div>
        </Card>
        <Card
          i={1}
          className="bg-sun text-on-accent md:col-span-2"
          title={t('site.panel.trend.title')}
          body={t('site.panel.trend.body')}
        >
          <div aria-hidden className="flex h-28 items-end gap-2">
            {BARS.map((h, i) => (
              <span
                key={h}
                className={cn(
                  'flex-1 origin-bottom rounded-t-lg transition-transform duration-500 group-hover:scale-y-110',
                  i === BARS.length - 1 ? 'bg-primary' : 'bg-surface/80',
                )}
                style={{ height: `${h}%` }}
              />
            ))}
          </div>
        </Card>
        <Card
          i={2}
          className="border border-line bg-surface text-ink md:col-span-2"
          title={t('site.panel.ask.title')}
          body={t('site.panel.ask.body')}
        >
          <div aria-hidden className="space-y-2 text-sm">
            <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-primary px-3 py-2 text-on-primary">
              {t('site.mock.ask.q')}
            </p>
            <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-sunken px-3 py-2">{t('site.mock.ask.a')}</p>
          </div>
        </Card>
        <Card
          i={3}
          className="bg-peach text-on-accent md:col-span-2"
          title={t('site.panel.family.title')}
          body={t('site.panel.family.body')}
        >
          <div aria-hidden className="space-y-2">
            {[
              { icon: Pill, k: 'morning' },
              { icon: CalendarClock, k: 'visit' },
            ].map(({ icon: Icon, k }) => (
              <div key={k} className="flex items-center gap-3 rounded-xl bg-surface/90 px-3 py-2 text-sm text-ink">
                <Icon size={16} />
                <span className="min-w-0 flex-1 truncate font-semibold">{t(`site.mock.remind.${k}.title`)}</span>
                <Bell size={14} className="text-ink-2" />
              </div>
            ))}
          </div>
        </Card>
        <Card
          i={4}
          className="bg-lime text-on-accent md:col-span-2"
          title={t('site.bento.family.title')}
          body={t('site.bento.family.body')}
        >
          <div aria-hidden className="flex -space-x-3">
            {(['ammu', 'abbu', 'nusrat', 'ayaan'] as const).map((m, i) => (
              <span
                key={m}
                className={cn(
                  'inline-flex size-12 items-center justify-center rounded-full border-4 border-lime font-semibold',
                  ['bg-sun', 'bg-lilac', 'bg-peach', 'bg-surface'][i],
                )}
              >
                {t(`site.mock.member.${m}`).slice(0, 1)}
              </span>
            ))}
          </div>
        </Card>
        <Card
          i={5}
          className="border border-line bg-surface text-ink md:col-span-3"
          title={t('site.bento.share.title')}
          body={t('site.bento.share.body')}
        >
          <div aria-hidden className="flex items-center gap-3 rounded-2xl bg-sunken px-4 py-3 text-sm">
            <Link2 size={18} className="shrink-0 text-violet" />
            <span className="min-w-0 flex-1 truncate font-medium">jotno.bipulhf.dev/s/••••••</span>
            <span className="shrink-0 rounded-full bg-amber-bg px-2.5 py-1 text-xs font-semibold text-amber">
              {t('site.bento.share.expires')}
            </span>
          </div>
        </Card>
        <Card
          i={6}
          className="border border-line bg-surface text-ink md:col-span-3"
          title={t('site.bento.qr.title')}
          body={t('site.bento.qr.body')}
        >
          <div aria-hidden className="flex items-center gap-4">
            <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-primary text-on-primary">
              <QrCode size={34} />
            </span>
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{t('site.bento.qr.blood')}</p>
              <p className="text-ink-2">{t('site.bento.qr.allergy')}</p>
            </div>
          </div>
        </Card>
      </div>
      <div className="reveal mt-8 flex justify-center">
        <Link
          to="/signup"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 font-semibold text-ink transition-colors hover:bg-sunken"
        >
          {t('site.bento.cta')}
          <ArrowUpRight size={18} aria-hidden />
        </Link>
      </div>
    </section>
  )
}
