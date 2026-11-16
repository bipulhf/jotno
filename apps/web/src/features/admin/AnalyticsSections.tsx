import { formatBytes, formatDate, formatNumber, formatRelative, formatTaka } from '@jotno/shared/format'
import type { AdminAnalyticsDto } from '@jotno/shared/types/admin'
import { Link } from '@tanstack/react-router'
import { lazy, type ReactNode, Suspense, useState } from 'react'
import { Button } from '~/components/ui/Button'
import { Skeleton } from '~/components/ui/Skeleton'
import { useI18n } from '~/i18n/context'
import { dayBars, monthBars, percent, sum, usd } from './analytics-format'
import { DataTable } from './DataTable'
import { PlanSheet, type PlanTarget } from './PlanSheet'
import { planLabel } from './plan-label'
import { StatTile } from './StatTile'

const BarChart = lazy(() => import('./charts').then((m) => ({ default: m.BarChart })))
const ShareBars = lazy(() => import('./charts').then((m) => ({ default: m.ShareBars })))

type A = AdminAnalyticsDto

/** A titled block of the analytics page. */
export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-3 pt-2">
      <h2 id={id} className="font-heading text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Tiles({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">{children}</dl>
}

function ChartSlot({ children }: { children: ReactNode }) {
  return <Suspense fallback={<Skeleton className="h-52 w-full rounded-card" />}>{children}</Suspense>
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-3 rounded-card border border-line bg-surface p-3.5 shadow-soft">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </div>
  )
}

export function GrowthSection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  return (
    <Section id="an-growth" title={t('admin.analytics.growth')}>
      <Tiles>
        <StatTile label={t('admin.dash.users')} value={n(a.totals.users)} to="/admin/users" />
        <StatTile label={t('admin.dash.families')} value={n(a.totals.families)} to="/admin/families" />
        <StatTile label={t('admin.analytics.members')} value={n(a.totals.members)} />
        <StatTile label={t('admin.analytics.profileOnly')} value={n(a.totals.profileOnly)} />
        <StatTile label={t('admin.analytics.emailVerified')} value={n(a.totals.emailVerified)} />
        <StatTile label={t('admin.analytics.admins')} value={n(a.totals.platformAdmins)} />
      </Tiles>
      <div className="grid gap-3 lg:grid-cols-2">
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.signupsDaily')}
            summary={t('admin.analytics.total', { value: n(sum(a.signups.daily.map((d) => d.users))) })}
            data={dayBars(
              a.signups.daily,
              locale,
              (d) => d.users,
              (d) => [n(d.families)],
            )}
            format={n}
            headers={[t('admin.col.date'), t('admin.col.users')]}
            extraHeaders={[t('admin.col.families')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.signupsMonthly')}
            summary={t('admin.analytics.total', { value: n(sum(a.signups.monthly.map((d) => d.users))) })}
            data={monthBars(
              a.signups.monthly,
              locale,
              (d) => d.users,
              (d) => [n(d.families)],
            )}
            format={n}
            headers={[t('admin.col.month'), t('admin.col.users')]}
            extraHeaders={[t('admin.col.families')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
      </div>
    </Section>
  )
}

export function ActivitySection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  return (
    <Section id="an-active" title={t('admin.analytics.activity')}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <dl className="grid grid-cols-2 content-start gap-2">
          <StatTile label={t('admin.analytics.dau')} value={n(a.active.dau)} />
          <StatTile label={t('admin.analytics.wau')} value={n(a.active.wau)} />
          <StatTile label={t('admin.analytics.mau')} value={n(a.active.mau)} />
          <StatTile
            label={t('admin.analytics.stickiness')}
            value={a.active.mau ? percent(a.active.dau / a.active.mau, locale) : '-'}
          />
        </dl>
        <Box title={t('admin.analytics.lastSeen')}>
          <ChartSlot>
            <ShareBars
              emptyText={t('admin.analytics.noData')}
              rows={a.active.recency.map((r) => ({
                key: r.bucket,
                label: t(`admin.analytics.recency.${r.bucket}`),
                value: r.users,
                display: n(r.users),
              }))}
            />
          </ChartSlot>
        </Box>
      </div>
    </Section>
  )
}

export function MoneySection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  const tk = (v: number) => formatTaka(v, locale)
  const [planFor, setPlanFor] = useState<PlanTarget | null>(null)
  const thisMonth = a.revenue.monthly.at(-1)?.amountBdt ?? 0
  const today = Date.parse(a.generatedAt)
  return (
    <Section id="an-money" title={t('admin.analytics.money')}>
      <Tiles>
        <StatTile label={t('admin.analytics.paying')} value={n(a.plans.paying)} />
        <StatTile label={t('admin.analytics.revenueThisMonth')} value={tk(thisMonth)} />
        <StatTile
          label={t('admin.analytics.revenueTotal', { n: a.range.months })}
          value={tk(sum(a.revenue.monthly.map((m) => m.amountBdt)))}
        />
        <StatTile
          label={t('admin.dash.pending')}
          value={n(a.revenue.pending.count)}
          hint={tk(a.revenue.pending.amountBdt)}
          to="/admin/payments"
          tone={a.revenue.pending.count ? 'warning' : 'plain'}
        />
      </Tiles>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.revenueMonthly')}
            data={monthBars(
              a.revenue.monthly,
              locale,
              (m) => m.amountBdt,
              (m) => [n(m.payments), n(m.families)],
            )}
            format={tk}
            headers={[t('admin.col.month'), t('admin.col.amount')]}
            extraHeaders={[t('admin.col.payments'), t('admin.col.families')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
        <Box title={t('admin.analytics.byPlan')}>
          <ChartSlot>
            <ShareBars
              emptyText={t('admin.analytics.noData')}
              rows={a.plans.byPlan.map((p) => ({
                key: p.planCode,
                label: locale === 'bn' ? p.nameBn : p.nameEn,
                value: p.families,
                display: n(p.families),
              }))}
            />
          </ChartSlot>
        </Box>
      </div>
      <h3 className="pt-1 font-semibold">{t('admin.analytics.expiring')}</h3>
      <DataTable
        caption={t('admin.analytics.expiring')}
        rows={a.plans.expiring}
        rowKey={(r) => r.familyId}
        empty={t('admin.analytics.expiringNone')}
        columns={[
          {
            key: 'name',
            label: t('admin.col.family'),
            cell: (r) => (
              <Link
                to="/admin/families/$familyId"
                params={{ familyId: r.familyId }}
                className="inline-flex min-h-11 min-w-11 items-center font-semibold text-primary underline-offset-2 hover:underline lg:-my-2"
              >
                {r.name}
              </Link>
            ),
          },
          { key: 'plan', label: t('admin.col.plan'), cell: (r) => planLabel(r.planCode, t) },
          {
            key: 'ends',
            label: t('admin.col.ends'),
            cell: (r) =>
              `${formatDate(r.expiresAt, locale)} · ${t('admin.analytics.daysLeft', {
                n: Math.max(0, Math.ceil((Date.parse(r.expiresAt) - today) / 86_400_000)),
              })}`,
          },
        ]}
        actions={(r) => (
          <Button
            size="sm"
            variant="secondary"
            aria-label={t('admin.planSheet.changeFor', { family: r.name })}
            onClick={() =>
              setPlanFor({ id: r.familyId, name: r.name, planCode: r.planCode, planExpiresAt: r.expiresAt })
            }
          >
            {t('admin.planSheet.change')}
          </Button>
        )}
      />
      <PlanSheet family={planFor} open={planFor !== null} onOpenChange={(o) => !o && setPlanFor(null)} />
    </Section>
  )
}

export function AiSection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  const last = a.ai.monthly.at(-1)
  return (
    <Section id="an-ai" title={t('admin.analytics.ai')}>
      <Tiles>
        <StatTile label={t('admin.analytics.costThisMonth')} value={usd(last?.costUsd ?? 0)} to="/admin/ai-usage" />
        <StatTile label={t('admin.dash.uploads')} value={n(last?.uploads ?? 0)} />
        <StatTile label={t('admin.dash.questions')} value={n(last?.questions ?? 0)} />
      </Tiles>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.uploadsMonthly')}
            height="h-28"
            data={monthBars(a.ai.monthly, locale, (m) => m.uploads)}
            format={n}
            headers={[t('admin.col.month'), t('admin.dash.uploads')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.questionsMonthly')}
            height="h-28"
            data={monthBars(a.ai.monthly, locale, (m) => m.questions)}
            format={n}
            headers={[t('admin.col.month'), t('admin.dash.questions')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
        <ChartSlot>
          <BarChart
            title={t('admin.analytics.costMonthly')}
            height="h-28"
            data={monthBars(
              a.ai.monthly,
              locale,
              (m) => m.costUsd,
              (m) => [n(m.calls)],
            )}
            format={(v) => usd(v, v < 1 ? 3 : 2)}
            headers={[t('admin.col.month'), t('admin.col.cost')]}
            extraHeaders={[t('admin.col.calls')]}
            emptyText={t('admin.analytics.noData')}
          />
        </ChartSlot>
      </div>
      <h3 className="pt-1 font-semibold">{t('admin.analytics.byPurpose')}</h3>
      <DataTable
        caption={t('admin.analytics.byPurpose')}
        rows={a.ai.byPurpose}
        rowKey={(r) => r.purpose}
        empty={t('admin.ai.noneYet')}
        columns={[
          { key: 'purpose', label: t('admin.col.purpose'), cell: (r) => t(`admin.analytics.purpose.${r.purpose}`) },
          { key: 'calls', label: t('admin.col.calls'), cell: (r) => n(r.calls) },
          { key: 'cost', label: t('admin.col.cost'), cell: (r) => usd(r.costUsd, 3) },
        ]}
      />
    </Section>
  )
}

export function StorageSection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const b = (v: number) => formatBytes(v, locale)
  return (
    <Section id="an-storage" title={t('admin.analytics.storage')}>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <dl className="grid grid-cols-2 content-start gap-2 lg:grid-cols-1">
          <StatTile label={t('admin.dash.storage')} value={b(a.storage.totalBytes)} />
          <StatTile
            label={t('admin.analytics.avgStorage')}
            value={b(a.totals.families ? a.storage.totalBytes / a.totals.families : 0)}
          />
        </dl>
        <Box title={t('admin.analytics.topStorage')}>
          <ChartSlot>
            <ShareBars
              emptyText={t('admin.analytics.noData')}
              rows={a.storage.top.map((f) => ({
                key: f.familyId,
                label: (
                  <Link
                    to="/admin/families/$familyId"
                    params={{ familyId: f.familyId }}
                    className="text-primary underline-offset-2 hover:underline"
                  >
                    {f.name}
                  </Link>
                ),
                value: f.storageBytes,
                display: b(f.storageBytes),
              }))}
            />
          </ChartSlot>
        </Box>
      </div>
    </Section>
  )
}

export function PushJobsSection({ a }: { a: A }) {
  const { t, locale } = useI18n()
  const n = (v: number) => formatNumber(v, locale)
  return (
    <>
      <Section id="an-push" title={t('admin.analytics.push')}>
        <Tiles>
          <StatTile
            label={t('admin.analytics.pushUsers')}
            value={t('admin.analytics.pushUsersValue', {
              n: a.push.users,
              pct: percent(a.totals.users ? a.push.users / a.totals.users : 0, locale),
            })}
          />
          <StatTile label={t('admin.analytics.pushDevices')} value={n(a.push.devices)} />
          <StatTile
            label={t('admin.analytics.pushFailing')}
            value={n(a.push.failing)}
            tone={a.push.failing ? 'warning' : 'plain'}
          />
        </Tiles>
      </Section>
      <Section id="an-jobs" title={t('admin.analytics.jobs')}>
        <Tiles>
          <StatTile label={t('admin.dash.queued')} value={n(a.jobs.queued)} />
          <StatTile label={t('admin.analytics.jobsRunning')} value={n(a.jobs.running)} />
          <StatTile
            label={t('admin.dash.failed')}
            value={n(a.jobs.failed)}
            to="/admin/jobs"
            tone={a.jobs.failed ? 'warning' : 'plain'}
          />
          <StatTile label={t('admin.analytics.done24')} value={n(a.jobs.done24h)} />
          <StatTile label={t('admin.analytics.failed24')} value={n(a.jobs.failed24h)} />
          <StatTile
            label={t('admin.analytics.oldestQueued')}
            value={
              a.jobs.oldestQueuedAt
                ? formatRelative(new Date(a.jobs.oldestQueuedAt), new Date(a.generatedAt), locale)
                : '-'
            }
            hint={a.jobs.oldestQueuedAt ? undefined : t('admin.analytics.nothingWaiting')}
          />
        </Tiles>
        <h3 className="pt-1 font-semibold">{t('admin.analytics.byType')}</h3>
        <DataTable
          caption={t('admin.analytics.byType')}
          rows={a.jobs.byType}
          rowKey={(r) => r.type}
          empty={t('admin.empty')}
          columns={[
            {
              key: 'type',
              label: t('admin.col.type'),
              cell: (r) => <span className="font-mono text-sm">{r.type}</span>,
            },
            { key: 'done', label: t('admin.col.done'), cell: (r) => n(r.done) },
            { key: 'queued', label: t('admin.col.queued'), cell: (r) => n(r.queued) },
            { key: 'running', label: t('admin.col.running'), cell: (r) => n(r.running) },
            { key: 'failed', label: t('admin.col.failed'), cell: (r) => n(r.failed) },
          ]}
        />
      </Section>
    </>
  )
}
