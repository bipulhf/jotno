import { Copy, HeartPulse, KeyRound, Link2, Plus, WifiOff } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { SectionHead } from '../SectionHead'
import { EMERGENCY_QR } from './emergency-qr'

function Tile({
  i,
  title,
  body,
  className,
  children,
}: {
  i: number
  title: string
  body: string
  className: string
  children: ReactNode
}) {
  return (
    <article
      className={cn('reveal flex flex-col gap-7 overflow-hidden rounded-panel p-6 md:p-8', className)}
      style={{ '--i': i } as CSSProperties}
    >
      <div className="max-w-md space-y-2">
        <h3 className="text-xl leading-snug font-semibold tracking-tight text-inherit">{title}</h3>
        <p className="opacity-80">{body}</p>
      </div>
      {children}
    </article>
  )
}

/** The doctor's link: the link itself, what it holds and when it closes. */
function SharePicture() {
  const t = useT()
  return (
    <div aria-hidden className="mt-auto space-y-3 rounded-sheet border border-line bg-surface p-4 shadow-soft">
      <div className="flex items-center gap-3 rounded-2xl bg-sunken py-2 pr-2 pl-4">
        <Link2 size={18} className="shrink-0 text-ink-2" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">jotno.bipulhf.dev/s/7KqP2x</span>
        <span className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 text-sm font-semibold text-on-primary">
          <Copy size={14} />
          <span className="hidden sm:inline">{t('site.bento.share.copy')}</span>
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {(['rx', 'lab'] as const).map((k) => (
          <span key={k} className="rounded-full bg-tint px-3 py-1 text-sm font-medium text-ink">
            {t(`site.bento.share.${k}`)}
          </span>
        ))}
        <span className="ml-auto rounded-full bg-amber-bg px-3 py-1 text-sm font-semibold text-amber">
          {t('site.bento.share.closes')}
        </span>
      </div>
    </div>
  )
}

const MEMBERS = [
  { k: 'ammu', tone: 2 },
  { k: 'abbu', tone: 3 },
  { k: 'nusrat', tone: 5 },
  { k: 'ayaan', tone: 1 },
] as const

/** Everyone in the family as the app draws them: their own colour and initial. */
function FamilyPicture() {
  const t = useT()
  return (
    <ul aria-hidden className="mt-auto grid max-w-sm grid-cols-5 gap-2">
      {MEMBERS.map((m) => (
        <li key={m.k} className="flex min-w-0 flex-col items-center gap-2">
          <span
            className="inline-flex size-12 items-center justify-center rounded-full text-base font-semibold"
            style={{ background: `var(--jt-m${m.tone}-bg)`, color: `var(--jt-m${m.tone}-ink)` }}
          >
            {t(`site.demo.initial.${m.k}`)}
          </span>
          <span className="max-w-full truncate text-sm font-medium text-ink">{t(`site.demo.member.${m.k}`)}</span>
        </li>
      ))}
      <li className="flex min-w-0 flex-col items-center gap-2">
        <span className="inline-flex size-12 items-center justify-center rounded-full border-2 border-dashed border-line-strong text-ink-2">
          <Plus size={22} />
        </span>
        <span className="text-sm text-ink-2">{t('site.bento.family.add')}</span>
      </li>
    </ul>
  )
}

/** The emergency card: who, blood group, the allergy that matters, and the QR a helper scans. */
function QrPicture() {
  const t = useT()
  return (
    <div
      aria-hidden
      className="mt-auto flex items-center gap-5 rounded-sheet border border-line bg-surface p-4 shadow-soft"
    >
      <svg
        viewBox={`-1 -1 ${EMERGENCY_QR.size + 2} ${EMERGENCY_QR.size + 2}`}
        className="size-28 shrink-0 rounded-xl bg-paper p-1 text-paper-ink"
        shapeRendering="crispEdges"
        aria-hidden
      >
        <path d={EMERGENCY_QR.path} fill="currentColor" />
      </svg>
      <div className="min-w-0 space-y-1.5">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-high">
          <HeartPulse size={16} />
          {t('emergency.title')}
        </p>
        <p className="text-lg font-semibold text-ink">{t('site.demo.member.abbu')}</p>
        <p className="text-sm font-semibold text-ink">{t('site.bento.qr.blood')}</p>
        <p className="text-sm text-ink-2">{t('site.bento.qr.allergy')}</p>
      </div>
    </div>
  )
}

/** Smaller features as a grid of tiles: a link for the doctor, offline use, the family, the emergency card. */
export function MoreGrid() {
  const t = useT()
  return (
    <section aria-labelledby="more-title" className="mx-auto max-w-7xl px-4 pb-16 md:px-6 md:pb-24">
      <SectionHead id="more-title" eyebrow={t('site.more.label')} title={t('site.more.title')} />
      <div className="mt-10 grid gap-4 md:mt-12 md:grid-cols-6">
        <Tile
          i={0}
          className="border border-line bg-surface text-ink md:col-span-4"
          title={t('site.bento.share.title')}
          body={t('site.bento.share.body')}
        >
          <SharePicture />
        </Tile>
        <Tile
          i={1}
          className="bg-primary text-on-primary md:col-span-2 dark:border dark:border-line dark:bg-surface dark:text-ink"
          title={t('site.bento.offline.title')}
          body={t('site.bento.offline.body')}
        >
          <div aria-hidden className="mt-auto flex gap-3">
            {[
              { k: 'offline', Icon: WifiOff },
              { k: 'lock', Icon: KeyRound },
            ].map(({ k, Icon }) => (
              <span
                key={k}
                className="inline-flex size-14 items-center justify-center rounded-2xl bg-on-primary/10 text-on-primary dark:bg-sunken dark:text-ink"
              >
                <Icon size={26} />
              </span>
            ))}
          </div>
        </Tile>
        <Tile
          i={2}
          className="bg-lime text-on-accent md:col-span-3"
          title={t('site.bento.family.title')}
          body={t('site.bento.family.body')}
        >
          <FamilyPicture />
        </Tile>
        <Tile
          i={3}
          className="bg-lilac text-on-accent md:col-span-3"
          title={t('site.bento.qr.title')}
          body={t('site.bento.qr.body')}
        >
          <QrPicture />
        </Tile>
      </div>
    </section>
  )
}
