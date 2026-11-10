import { Link } from '@tanstack/react-router'
import { AlertTriangle, ChevronRight, Link2, QrCode, Share2 } from 'lucide-react'
import { buttonClass } from '~/components/ui/Button'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { useEmergencyCard } from '../emergency/queries'
import { useShares } from './queries'

/** Member Overview (02 §6.9): emergency card preview + [Show emergency QR], and "Share with a doctor". */
export function MemberCareActions({ memberId, canShare }: { memberId: string; canShare: boolean }) {
  const { t } = useI18n()
  const card = useEmergencyCard(memberId)
  const shares = useShares(memberId)
  const active = (shares.data ?? []).filter((s) => s.status === 'active').length
  const c = card.data
  return (
    <div className="space-y-3">
      {canShare ? (
        <Link to="/app/share" search={{ member: memberId }} className={cn(buttonClass('primary', 'md', true), 'gap-2')}>
          <Share2 size={20} aria-hidden />
          {t('share.cta')}
        </Link>
      ) : null}
      <section aria-labelledby="em-prev" className="overflow-hidden rounded-card border border-high/40 bg-surface">
        <Link
          to="/app/family/$memberId/emergency"
          params={{ memberId }}
          className="press flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-sunken"
        >
          <AlertTriangle size={22} aria-hidden className="shrink-0 text-high" />
          <span className="min-w-0 flex-1">
            <span id="em-prev" className="block font-semibold">
              {t('emergency.preview')}
            </span>
            <span className="block text-sm text-ink-2">
              {c
                ? [
                    c.bloodGroup !== 'unknown' ? t('emergency.blood', { g: c.bloodGroup }) : null,
                    c.allergies.length
                      ? t('emergency.allergyCount', { n: c.allergies.length })
                      : t('emergency.noAllergies'),
                    t('emergency.contactCount', { n: c.contacts.length }),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : ' '}
            </span>
          </span>
          <ChevronRight size={20} aria-hidden className="text-ink-3" />
        </Link>
        <Link
          to="/app/family/$memberId/emergency/qr"
          params={{ memberId }}
          className="press flex min-h-12 items-center gap-3 border-t border-line px-4 font-semibold text-primary hover:bg-sunken"
        >
          <QrCode size={20} aria-hidden />
          {t('emergency.showQr')}
        </Link>
      </section>
      {shares.data?.length ? (
        <Link
          to="/app/family/$memberId/shares"
          params={{ memberId }}
          className="press flex min-h-12 items-center gap-3 rounded-card border border-line bg-surface px-4 hover:bg-sunken"
        >
          <Link2 size={20} aria-hidden className="text-ink-2" />
          <span className="min-w-0 flex-1 py-2">
            <span className="block">{t('share.listLink')}</span>
            <span className="block text-sm text-ink-2">{t('share.activeCount', { n: active })}</span>
          </span>
          <ChevronRight size={20} aria-hidden className="text-ink-3" />
        </Link>
      ) : null}
    </div>
  )
}
