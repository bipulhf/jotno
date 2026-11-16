import { formatDate, formatTime } from '@jotno/shared/format'
import type { ShareDto } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Link2, Share2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { AppBar } from '~/components/ui/AppBar'
import { Button, buttonClass } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { PageContainer } from '~/components/ui/PageContainer'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { useMe, useMember } from '~/lib/queries'
import { sharesKey, useShares } from './queries'

const PILL: Record<ShareDto['status'], string> = {
  active: 'bg-success-bg text-success-ink',
  expired: 'bg-sunken text-ink-2',
  revoked: 'bg-high-bg text-high',
}

/** Member → Shares (01 §9): expiry, views, last viewed, revoke. */
export function SharesPage({ memberId }: { memberId: string }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const member = useMember(memberId)
  const q = useShares(memberId)
  const [revoke, setRevoke] = useState<ShareDto | null>(null)
  const isAdmin = me.data?.role === 'owner' || me.data?.role === 'admin'
  const canShare = isAdmin || me.data?.memberId === memberId
  const when = (iso: string) => {
    const d = new Date(iso)
    return `${formatDate(d, locale, 'dayMonth')}, ${formatTime(d, locale)}`
  }
  return (
    <>
      <AppBar
        title={t('share.listTitle')}
        onBack={() =>
          router.history.length > 1
            ? router.history.back()
            : void navigate({ to: '/app/family/$memberId', params: { memberId } })
        }
      />
      <PageContainer className="space-y-4">
        {member.data ? <p className="text-ink-2">{t('share.listHint', { name: member.data.name })}</p> : null}
        {q.isPending ? (
          <RowsSkeleton rows={3} trailing />
        ) : q.isError ? (
          <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
        ) : !q.data.length ? (
          <EmptyState
            icon={<Link2 size={28} aria-hidden />}
            title={t('share.listEmpty')}
            body={t('share.listEmptyBody')}
            action={
              canShare ? (
                <Link to="/app/share" search={{ member: memberId }} className={buttonClass('primary', 'md', true)}>
                  {t('share.cta')}
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {q.data.map((s) => (
              <li key={s.id} className="flex flex-col gap-2 rounded-card border border-line bg-surface px-4 py-3">
                <div className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{t('share.records', { n: s.recordCount })}</span>
                    <span className="block text-sm text-ink-2">
                      {t('share.madeBy', { name: s.createdByName ?? t('share.someone'), date: when(s.createdAt) })}
                    </span>
                  </span>
                  <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold', PILL[s.status])}>
                    {t(`share.status.${s.status}`)}
                  </span>
                </div>
                <p className="text-sm text-ink-2">
                  {[
                    s.status === 'active'
                      ? t('share.until', { time: when(s.expiresAt) })
                      : s.status === 'revoked' && s.revokedAt
                        ? t('share.revokedOn', { time: when(s.revokedAt) })
                        : t('share.expiredOn', { time: when(s.expiresAt) }),
                    t('share.views', { n: s.viewCount }),
                    s.lastViewedAt ? t('share.lastViewed', { time: when(s.lastViewedAt) }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {s.status === 'active' && s.canRevoke ? (
                  <Button
                    size="sm"
                    variant="destructiveOutline"
                    className="mt-auto self-start"
                    onClick={() => setRevoke(s)}
                  >
                    {t('share.revoke')}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canShare && q.data?.length ? (
          <Link
            to="/app/share"
            search={{ member: memberId }}
            className={cn(buttonClass('secondary', 'md', true), 'gap-2 md:w-auto md:px-6')}
          >
            <Share2 size={20} aria-hidden />
            {t('share.cta')}
          </Link>
        ) : null}
      </PageContainer>
      <ConfirmSheet
        open={revoke !== null}
        onOpenChange={(o) => !o && setRevoke(null)}
        title={t('share.revokeTitle')}
        body={t('share.revokeBody')}
        confirmLabel={t('share.revoke')}
        destructive
        onConfirm={async () => {
          if (!revoke) return
          try {
            await api.post(`/shares/${revoke.id}/revoke`)
            await qc.invalidateQueries({ queryKey: sharesKey(memberId) })
            toast.success(t('share.revoked'))
            setRevoke(null)
          } catch (e) {
            toast.error(errorMessage(e, t))
          }
        }}
      />
    </>
  )
}
