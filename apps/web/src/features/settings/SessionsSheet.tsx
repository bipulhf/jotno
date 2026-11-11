import { formatRelative } from '@jotno/shared/format'
import { useQueryClient } from '@tanstack/react-query'
import { MonitorSmartphone } from 'lucide-react'
import { toast } from 'sonner'
import { RowsSkeleton } from '~/components/skeletons/AppSkeletons'
import { Button } from '~/components/ui/Button'
import { Chip } from '~/components/ui/Chip'
import { ErrorState } from '~/components/ui/ErrorState'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { qk, useSessions } from '~/lib/queries'

/** Settings → Sessions & devices, in a sheet over settings: where you're signed in, sign out remotely. */
export function SessionsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t, locale } = useI18n()
  const qc = useQueryClient()
  const sessions = useSessions()
  const now = new Date()
  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      toast.success(done)
      await qc.invalidateQueries({ queryKey: qk.sessions })
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }
  const others = sessions.data?.filter((s) => !s.current) ?? []
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('settings.sessions')}>
      <div className="space-y-4">
        {sessions.isPending ? (
          <RowsSkeleton rows={2} trailing />
        ) : sessions.isError ? (
          <ErrorState message={errorMessage(sessions.error, t)} onRetry={() => void sessions.refetch()} />
        ) : (
          <>
            <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {sessions.data.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <MonitorSmartphone size={24} aria-hidden className="shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {s.deviceLabel}{' '}
                      {s.current ? (
                        <Chip variant="episode" className="ml-1">
                          {t('settings.thisDevice')}
                        </Chip>
                      ) : null}
                    </p>
                    <p className="text-sm text-ink-2">
                      {t('settings.lastActive', { when: formatRelative(new Date(s.lastSeenAt), now, locale) })}
                      {' · '}
                      {t('settings.firstSeen', { when: formatRelative(new Date(s.createdAt), now, locale) })}
                    </p>
                  </div>
                  {s.current ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => act(() => api.delete(`/me/sessions/${s.id}`), t('settings.signedOutDevice'))}
                    >
                      {t('settings.signOut')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {others.length > 0 ? (
              <Button
                variant="destructiveOutline"
                block
                onClick={() => act(() => api.post('/me/sessions/revoke-others'), t('settings.signedOutOthers'))}
              >
                {t('settings.signOutOthersAction')}
              </Button>
            ) : (
              <p className="text-ink-2">{t('settings.onlyThisDevice')}</p>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
