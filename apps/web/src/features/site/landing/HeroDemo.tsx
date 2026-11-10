import { Bell, CalendarClock, FileText, MessageCircleQuestion, ScanLine, Sparkles } from 'lucide-react'
import { type CSSProperties, useEffect, useState } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useAutoCycle } from './use-auto-cycle'

const SCENES = [
  { key: 'scan', icon: ScanLine },
  { key: 'ask', icon: MessageCircleQuestion },
  { key: 'remind', icon: Bell },
] as const

function ScanScene() {
  const t = useT()
  const rows = ['doctor', 'medicine', 'dose'] as const
  return (
    <div className="space-y-3">
      <p className="font-heading text-md font-semibold text-ink">{t('site.mock.scan.title')}</p>
      <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-3">
        <div className="space-y-2">
          <span className="block h-2.5 w-2/5 rounded-full bg-sunken" />
          <span className="block h-2 w-4/5 rounded-full bg-sunken" />
          <span className="block h-2 w-3/5 rounded-full bg-sunken" />
          <span className="block h-2 w-4/6 rounded-full bg-sunken" />
          <span className="block h-2 w-1/2 rounded-full bg-sunken" />
        </div>
        <span className="animate-scan absolute inset-x-2 h-0.5 rounded-full bg-violet shadow-[0_0_12px_2px] shadow-violet/50" />
      </div>
      {rows.map((r, i) => (
        <div
          key={r}
          className="animate-slide-down flex items-center justify-between gap-2 rounded-xl bg-sunken px-3 py-2"
          style={{ '--i': i + 2 } as CSSProperties}
        >
          <span className="text-xs text-ink-2">{t(`site.mock.scan.${r}.label`)}</span>
          <span className="text-xs font-semibold text-ink">{t(`site.mock.scan.${r}.value`)}</span>
        </div>
      ))}
      <p
        className="animate-slide-down flex items-center gap-1.5 rounded-full bg-violet-soft px-3 py-1.5 text-xs font-semibold text-violet"
        style={{ '--i': 6 } as CSSProperties}
      >
        <Sparkles size={14} /> {t('site.mock.scan.read')}
      </p>
    </div>
  )
}

function AskScene() {
  const t = useT()
  const [answered, setAnswered] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setAnswered(true), 1300)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="space-y-3 pt-2">
      <div className="animate-slide-down ml-auto w-fit max-w-[88%] rounded-3xl rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-on-primary">
        {t('site.mock.ask.q')}
      </div>
      {answered ? (
        <div className="animate-slide-down max-w-[92%] rounded-3xl rounded-bl-md border border-line bg-surface px-3.5 py-2.5 text-sm text-ink shadow-soft">
          <p>{t('site.mock.ask.a')}</p>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-violet-soft px-2 py-0.5 text-[11px] font-semibold text-violet">
            <FileText size={11} /> {t('site.mock.ask.source')}
          </span>
        </div>
      ) : (
        <div className="flex w-fit gap-1 rounded-3xl rounded-bl-md border border-line bg-surface px-4 py-3">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="animate-dot size-1.5 rounded-full bg-ink-2"
              style={{ '--i': i } as CSSProperties}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function RemindScene() {
  const t = useT()
  const notes = [
    { icon: Bell, title: t('site.mock.reminder'), meta: t('site.demo.now'), tone: 'bg-sun' },
    {
      icon: CalendarClock,
      title: t('site.mock.remind.visit.title'),
      meta: t('site.mock.remind.visit.meta'),
      tone: 'bg-lilac',
    },
  ]
  return (
    <div className="space-y-2.5 pt-2">
      <p className="text-center font-heading text-[2.25rem] leading-none font-semibold text-ink tabular">
        {t('site.demo.clock')}
      </p>
      <p className="pb-2 text-center text-xs text-ink-2">{t('site.demo.date')}</p>
      {notes.map((n, i) => (
        <div
          key={n.title}
          className="animate-slide-down flex items-start gap-3 rounded-2xl border border-line bg-surface/95 p-3 shadow-soft"
          style={{ '--i': i * 4 } as CSSProperties}
        >
          <span
            className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-xl text-on-accent', n.tone)}
          >
            <n.icon size={16} />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-[11px] text-ink-2">
              <b className="font-semibold text-ink">{t('app.name')}</b> · {n.meta}
            </span>
            <span className="block text-sm font-semibold text-ink">{n.title}</span>
          </span>
        </div>
      ))}
    </div>
  )
}

/** The hero's phone: scanning a prescription, asking a question and a reminder arriving, in turn. */
export function HeroDemo() {
  const t = useT()
  const [paused, setPaused] = useState(false)
  const [index, setIndex] = useAutoCycle(SCENES.length, 4200, paused)
  const scene = SCENES[index]?.key ?? 'scan'
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hovering only pauses the demo; the tab buttons do the work
    <div
      data-autoplay
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        aria-hidden
        className="relative mx-auto h-[540px] w-[280px] overflow-hidden rounded-[46px] border-[10px] border-ink bg-bg shadow-float md:w-[300px]"
      >
        <span className="absolute top-2 left-1/2 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-ink" />
        <div className="flex items-center justify-between px-5 pt-8 pb-2 text-[11px] font-semibold text-ink-2">
          <span>{t('site.demo.clock')}</span>
          <span className="flex items-center gap-1">
            <span className="relative flex size-2">
              <span className="animate-ping-soft absolute inline-flex size-full rounded-full bg-success" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            {t('app.name')}
          </span>
        </div>
        <div key={scene} className="animate-fade px-4">
          {scene === 'scan' ? <ScanScene /> : scene === 'ask' ? <AskScene /> : <RemindScene />}
        </div>
      </div>
      <div className="mt-5 flex justify-center gap-2">
        {SCENES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              'relative inline-flex min-h-11 items-center gap-2 overflow-hidden rounded-full px-4 text-sm font-semibold transition-colors',
              i === index ? 'bg-primary text-on-primary' : 'bg-surface text-ink-2 shadow-soft hover:text-ink',
            )}
          >
            <s.icon size={16} aria-hidden />
            {t(`site.demo.tab.${s.key}`)}
            {i === index && !paused ? (
              <span
                key={index}
                aria-hidden
                className="animate-progress absolute inset-x-0 bottom-0 h-0.5 bg-on-primary/60"
                style={{ '--jt-progress-ms': '4200ms' } as CSSProperties}
              />
            ) : null}
          </button>
        ))}
      </div>
    </div>
  )
}
