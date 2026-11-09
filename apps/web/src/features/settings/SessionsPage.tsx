import { formatRelative } from '@jotno/shared/format'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { MonitorSmartphone } from 'lucide-react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Chip } from '~/components/ui/Chip'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { qk, useSessions } from '~/lib/queries'

export function SessionsPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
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
    <>
      <AppBar title={t('settings.sessions')} onBack={() => void navigate({ to: '/app/settings' })} />
      <div className="mx-auto max-w-[720px] space-y-4 px-4 py-5">
        {sessions.isPending ? (
          <ListSkeleton rows={2} label={t('state.loading')} />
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
    </>
  )
}
