import { formatBytes, formatDate, formatRelative } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import type { AdminUserDetail } from '@jotno/shared/types/admin'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowLeft, ExternalLink, KeyRound, ShieldCheck, Smartphone } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { toast } from 'sonner'
import { Button, buttonClass } from '~/components/ui/Button'
import { ConfirmSheet } from '~/components/ui/ConfirmSheet'
import { ErrorState } from '~/components/ui/ErrorState'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { api, errorMessage } from '~/lib/api'
import { AdminHeader } from './AdminShell'
import { Pill } from './Pill'
import { PlanSheet } from './PlanSheet'
import { planLabel } from './plan-label'
import { useAdmin } from './queries'

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0 sm:flex-row sm:gap-3">
          <dt className="shrink-0 text-sm text-ink-2 sm:w-36">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Panel({ title, id, children }: { title: string; id: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 rounded-card border border-line bg-surface p-4">
      <h2 id={id} className="font-heading text-md font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

/**
 * One login account (admin): account facts, signed-in devices and the family it belongs to, with the
 * family actions (change plan, reset this login's password, disable). Never any health information.
 */
export function UserDetailPage({ userId }: { userId: string }) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const q = useAdmin<AdminUserDetail>(`/users/${userId}`)
  const [planOpen, setPlanOpen] = useState(false)
  const [reset, setReset] = useState(false)
  const [disable, setDisable] = useState(false)
  const now = new Date()

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn()
      await qc.invalidateQueries({ queryKey: ['admin'] })
      toast.success(done)
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  return (
    <>
      <Link
        to="/admin/users"
        className="press inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft size={18} aria-hidden />
        {t('admin.nav.users')}
      </Link>
      {q.isPending ? (
        <ListSkeleton rows={4} label={t('state.loading')} />
      ) : q.isError ? (
        <ErrorState message={errorMessage(q.error, t)} onRetry={() => void q.refetch()} />
      ) : (
        <UserBody
          u={q.data}
          now={now}
          onPlan={() => setPlanOpen(true)}
          onReset={() => setReset(true)}
          onDisable={() => setDisable(true)}
        />
      )}
      {q.data?.family ? (
        <>
          <PlanSheet family={q.data.family} open={planOpen} onOpenChange={setPlanOpen} />
          <ConfirmSheet
            open={reset}
            onOpenChange={setReset}
            title={t('admin.families.resetTitle', { name: q.data.name })}
            body={t('admin.families.resetBody')}
            confirmLabel={t('admin.families.resetPassword')}
            onConfirm={async () => {
              const fam = q.data.family
              if (!fam) return
              await run(
                () => api.post(`/admin/families/${fam.id}/users/${q.data.id}/reset-password`),
                t('admin.families.resetDone'),
              )
              setReset(false)
            }}
          />
          <ConfirmSheet
            open={disable}
            onOpenChange={setDisable}
            title={q.data.family.disabled ? t('admin.families.enable') : t('admin.families.disableTitle')}
            body={q.data.family.disabled ? t('admin.families.enableBody') : t('admin.families.disableBody')}
            confirmLabel={q.data.family.disabled ? t('admin.families.enable') : t('admin.families.disable')}
            destructive={!q.data.family.disabled}
            onConfirm={async () => {
              const fam = q.data.family
              if (!fam) return
              await run(
                () => api.put(`/admin/families/${fam.id}/disabled`, { disabled: !fam.disabled }),
                t('admin.saved'),
              )
              setDisable(false)
            }}
          />
        </>
      ) : null}
    </>
  )
}

function UserBody({
  u,
  now,
  onPlan,
  onReset,
  onDisable,
}: {
  u: AdminUserDetail
  now: Date
  onPlan: () => void
  onReset: () => void
  onDisable: () => void
}) {
  const { t, locale } = useI18n()
  const f = u.family
  return (
    <>
      <div className="space-y-2">
        <AdminHeader title={u.name} />
        <div className="flex flex-wrap items-center gap-2">
          {u.isPlatformAdmin ? (
            <Pill>
              <ShieldCheck size={12} aria-hidden />
              {t('admin.users.platformAdmin')}
            </Pill>
          ) : null}
          {u.disabled ? <Pill tone="danger">{t('admin.users.disabled')}</Pill> : null}
          <p className="text-sm text-ink-2">{t('admin.users.privacy')}</p>
        </div>
      </div>
      {u.mustChangePassword ? (
        <p role="status" className="flex items-center gap-2 rounded-card border border-amber/40 bg-amber-bg p-3">
          <KeyRound size={18} aria-hidden className="shrink-0 text-amber" />
          {t('admin.users.mustChange')}
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title={t('admin.users.account')} id="acct-h">
          <Facts
            rows={[
              [
                t('admin.col.phone'),
                <span key="phone" className="whitespace-nowrap">
                  {formatBdPhone(u.phone, locale)}
                </span>,
              ],
              [
                t('admin.users.email'),
                u.email
                  ? t(u.emailVerified ? 'admin.users.emailVerified' : 'admin.users.emailUnverified', { email: u.email })
                  : t('admin.users.noEmail'),
              ],
              [t('admin.users.language'), t(`language.${u.locale}`)],
              [t('admin.col.joined'), formatDate(u.createdAt, locale)],
              [
                t('admin.col.lastSeen'),
                u.lastSeenAt ? formatRelative(new Date(u.lastSeenAt), now, locale) : t('admin.users.never'),
              ],
              [t('admin.users.push'), t('admin.users.pushValue', { n: u.pushDevices })],
            ]}
          />
        </Panel>

        <Panel title={t('admin.users.family')} id="fam-h">
          {f ? (
            <>
              <Facts
                rows={[
                  [
                    t('admin.col.family'),
                    <Link
                      key="family"
                      to="/admin/families/$familyId"
                      params={{ familyId: f.id }}
                      className="font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      {f.name}
                    </Link>,
                  ],
                  [t('admin.col.role'), u.role ? t(`family.role.${u.role}`) : '—'],
                  [
                    t('admin.col.plan'),
                    <span key="plan" className="font-semibold">
                      {planLabel(f.planCode, t)}
                      {f.planExpiresAt ? ` · ${formatDate(f.planExpiresAt, locale)}` : ''}
                    </span>,
                  ],
                  [t('admin.col.members'), t('admin.users.familyFacts', { members: f.members, logins: f.logins })],
                  [t('admin.col.storage'), formatBytes(f.storageBytes, locale)],
                  [t('admin.col.owner'), f.ownerName ?? '—'],
                ]}
              />
              {f.disabled ? (
                <p role="status" className="rounded-card bg-high-bg p-3 font-medium text-high">
                  {t('admin.families.isDisabled')}
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button size="sm" onClick={onPlan}>
                  {t('admin.planSheet.change')}
                </Button>
                <Link
                  to="/admin/families/$familyId"
                  params={{ familyId: f.id }}
                  className={buttonClass('secondary', 'sm')}
                >
                  <ExternalLink size={16} aria-hidden />
                  {t('admin.users.openFamily')}
                </Link>
                <Button size="sm" variant="secondary" onClick={onReset}>
                  {t('admin.families.resetPassword')}
                </Button>
                <Button size="sm" variant={f.disabled ? 'secondary' : 'destructiveOutline'} onClick={onDisable}>
                  {f.disabled ? t('admin.families.enable') : t('admin.families.disable')}
                </Button>
              </div>
            </>
          ) : (
            <p className="text-ink-2">{t('admin.users.noFamilyBody')}</p>
          )}
        </Panel>

        <Panel title={t('admin.users.devices')} id="dev-h">
          {u.devices.length ? (
            <ul className="divide-y divide-line">
              {u.devices.map((d) => (
                <li key={d.id} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
                  <Smartphone size={20} aria-hidden className="mt-0.5 shrink-0 text-ink-2" />
                  <span className="min-w-0">
                    <span className="block font-medium break-words">{d.label || t('admin.users.unnamedDevice')}</span>
                    <span className="block text-sm text-ink-2">
                      {t('admin.users.deviceSeen', {
                        when: formatRelative(new Date(d.lastSeenAt), now, locale),
                        since: formatDate(d.createdAt, locale),
                      })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-ink-2">{t('admin.users.noDevices')}</p>
          )}
        </Panel>
      </div>
    </>
  )
}
