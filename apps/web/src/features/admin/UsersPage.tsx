import { formatDate, formatRelative } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminUserPage, AdminUserRow } from '@jotno/shared/types/admin'
import { Link, useNavigate } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AdminTableSkeleton } from '~/components/skeletons/AdminSkeletons'
import { Button } from '~/components/ui/Button'
import { ErrorState } from '~/components/ui/ErrorState'
import { useI18n } from '~/i18n/context'
import { errorMessage } from '~/lib/api'
import { cn } from '~/lib/cn'
import { EntityAvatar, SearchField } from './AdminBits'
import { AdminHeader } from './AdminShell'
import { DataTable } from './DataTable'
import { Pill } from './Pill'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

/** Every login account on the platform: search by name, phone, email or family; 25 per page. */
export function UsersPage({ q, page }: { q: string; page: number }) {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const [text, setText] = useState(q)
  useEffect(() => {
    const id = setTimeout(() => {
      const next = text.trim()
      if (next !== q) void navigate({ to: '/admin/users', search: next ? { q: next } : {}, replace: true })
    }, 300)
    return () => clearTimeout(id)
  }, [text, q, navigate])
  const list = useAdmin<AdminUserPage>(`/users?q=${encodeURIComponent(q)}&page=${page}`)
  const go = (p: number) =>
    void navigate({ to: '/admin/users', search: { ...(q ? { q } : {}), ...(p ? { page: p } : {}) } })
  const now = new Date()

  return (
    <>
      <AdminHeader title={t('admin.nav.users')} description={t('admin.desc.users')} />
      <SearchField
        label={t('admin.users.search')}
        hint={t('admin.users.searchHint')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="max-w-xl"
      />
      {list.isPending ? (
        <AdminTableSkeleton />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error, t)} onRetry={() => void list.refetch()} />
      ) : (
        <>
          {list.data.total > 0 ? (
            <p className="text-sm text-ink-2" aria-live="polite">
              {t('admin.users.count', {
                from: page * list.data.pageSize + 1,
                to: page * list.data.pageSize + list.data.users.length,
                total: list.data.total,
              })}
            </p>
          ) : null}
          <DataTable<AdminUserRow>
            caption={t('admin.nav.users')}
            rows={list.data.users}
            rowKey={(r) => r.id}
            empty={q ? t('admin.users.noMatch', { q }) : t('admin.users.none')}
            columns={[
              {
                key: 'user',
                label: t('admin.col.user'),
                cell: (r) => (
                  <span className="flex min-w-0 items-center gap-3">
                    <EntityAvatar id={r.id} name={r.name} size={40} />
                    <span className="block min-w-0">
                      <Link
                        to="/admin/users/$userId"
                        params={{ userId: r.id }}
                        className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-2 hover:underline lg:-my-2"
                      >
                        {r.name}
                      </Link>
                      <span className="block text-sm font-normal whitespace-nowrap text-ink-2">
                        {formatBdPhone(r.phone, locale)}
                      </span>
                      {r.isPlatformAdmin || r.disabled ? (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {r.isPlatformAdmin ? (
                            <Pill>
                              <ShieldCheck size={12} aria-hidden />
                              {t('admin.users.platformAdmin')}
                            </Pill>
                          ) : null}
                          {r.disabled ? <Pill tone="danger">{t('admin.users.disabled')}</Pill> : null}
                        </span>
                      ) : null}
                    </span>
                  </span>
                ),
              },
              {
                key: 'family',
                label: t('admin.col.family'),
                cell: (r) =>
                  r.familyId ? (
                    <span>
                      <Link
                        to="/admin/families/$familyId"
                        params={{ familyId: r.familyId }}
                        className="inline-flex min-h-11 min-w-11 items-center text-primary underline-offset-2 hover:underline lg:-my-2"
                      >
                        {r.familyName}
                      </Link>
                      {r.role ? <span className="block text-sm text-ink-2">{t(`family.role.${r.role}`)}</span> : null}
                    </span>
                  ) : (
                    <span className="text-ink-2">{t('admin.users.noFamily')}</span>
                  ),
              },
              {
                key: 'plan',
                label: t('admin.col.plan'),
                cell: (r) =>
                  r.planCode
                    ? `${planLabel(r.planCode, t)}${r.planExpiresAt ? ` · ${formatDate(r.planExpiresAt, locale)}` : ''}`
                    : '-',
              },
              {
                key: 'seen',
                label: t('admin.col.lastSeen'),
                cell: (r) => {
                  if (!r.lastSeenAt) return <span className="text-ink-2">{t('admin.users.never')}</span>
                  const recent = now.getTime() - new Date(r.lastSeenAt).getTime() < 7 * 86_400_000
                  return (
                    <span className="inline-flex items-center gap-2 whitespace-nowrap">
                      <span
                        aria-hidden
                        className={cn('size-2 shrink-0 rounded-full', recent ? 'bg-success' : 'bg-line-strong')}
                      />
                      {formatRelative(new Date(r.lastSeenAt), now, locale)}
                      {recent ? <span className="sr-only">({t('admin.users.activeRecently')})</span> : null}
                    </span>
                  )
                },
              },
              { key: 'joined', label: t('admin.col.joined'), cell: (r) => formatDate(r.createdAt, locale) },
            ]}
          />
          {list.data.total > list.data.pageSize ? (
            <nav className="flex items-center justify-between gap-2 pt-1" aria-label={t('admin.nav.users')}>
              <Button size="sm" variant="ghost" disabled={page === 0} onClick={() => go(page - 1)}>
                <ChevronLeft size={18} aria-hidden />
                {t('admin.prev')}
              </Button>
              <Button size="sm" variant="ghost" disabled={!list.data.hasMore} onClick={() => go(page + 1)}>
                {t('admin.next')}
                <ChevronRight size={18} aria-hidden />
              </Button>
            </nav>
          ) : null}
        </>
      )}
    </>
  )
}
