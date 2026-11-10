import type { PublicEmergencyDto } from '@jotno/shared/types/sharing'
import { Phone, ShieldOff } from 'lucide-react'
import { ThemeToggle } from '~/components/ui/ThemeToggle'
import { useI18n } from '~/i18n/context'
import { Bi, EmergencyCard } from './EmergencyCard'

/** Public `/e/:token` (01 §10): bilingual, big type, contacts first, nothing else; prints on one A4 page. */
export function PublicEmergencyPage({ card }: { card: PublicEmergencyDto | null }) {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh bg-bg print:bg-[transparent]">
      <header className="pt-safe mx-auto flex max-w-xl items-center justify-between gap-3 px-4 pt-3 pb-2 print:hidden">
        <span className="flex min-h-12 items-center gap-2">
          <img src="/icons/logo-96.webp" alt="" width={30} height={36} className="h-9 w-auto" />
          <span className="font-heading text-lg font-semibold text-heading">{t('emergency.bi.app')}</span>
        </span>
        <ThemeToggle />
      </header>
      <main id="main" className="mx-auto max-w-xl px-4 pb-10 print:max-w-none print:p-0">
        {card ? (
          <>
            <h1 className="sr-only">{t('emergency.card.en.title')}</h1>
            <EmergencyCard card={card} />
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 pt-16 text-center">
            <span className="inline-flex size-16 items-center justify-center rounded-full bg-sunken text-ink-2">
              <ShieldOff size={30} aria-hidden />
            </span>
            <h1 className="font-heading text-xl font-semibold">
              <Bi k="goneTitle" />
            </h1>
            <Bi k="goneBody" className="text-ink-2" />
            <a
              href="tel:999"
              className="press mt-2 inline-flex min-h-12 items-center gap-2 rounded-input bg-high px-5 font-semibold text-surface"
            >
              <Phone size={20} aria-hidden />
              <Bi k="call999" v={{ bn: { num: '৯৯৯' }, en: { num: '999' } }} className="text-left" />
            </a>
          </div>
        )}
      </main>
    </div>
  )
}
