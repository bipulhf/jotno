import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import { PublicShell } from '~/components/public/PublicShell'
import { Card } from '~/components/ui/Card'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useT } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'

export function VerifyEmailPage({ token }: { token: string }) {
  const t = useT()
  const q = useQuery({
    queryKey: ['verify-email', token],
    queryFn: () => api.post('/auth/verify-email', { token }),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  })
  return (
    <PublicShell title={t('auth.verify.title')}>
      {q.isPending ? (
        <ListSkeleton rows={1} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} />
      ) : (
        <Card tone="tinted" className="flex gap-3 p-4" role="status">
          <CircleCheck size={24} aria-hidden className="shrink-0 text-success" />
          <p>{t('auth.verify.done')}</p>
        </Card>
      )}
      <Link to="/app" className="mt-4 inline-flex min-h-12 items-center font-semibold text-primary underline">
        {t('state.goHome')}
      </Link>
    </PublicShell>
  )
}
