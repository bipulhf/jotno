import { formatBytes, formatNumber } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  BarChart3,
  Crown,
  DoorOpen,
  FileArchive,
  FileText,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  MonitorSmartphone,
  Pencil,
  Shield,
  User,
  Users,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { InstallPrompt } from '~/components/ui/InstallPrompt'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { ListGroup, ListRowButton, ListRowInner, listRowClass } from '~/components/ui/ListRow'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { analyticsEnabled, setAnalyticsEnabled } from '~/lib/analytics'
import { api, errorMessage } from '~/lib/api'
import { isLockEnabled } from '~/lib/app-lock'
import { cn } from '~/lib/cn'
import { logout } from '~/lib/logout'
import { qk, useFamily, useMe } from '~/lib/queries'
import { useUsage } from '~/lib/record-queries'
import { applyTextSize, applyTheme, type TextSize, type ThemePref } from '~/lib/theme'
import { NotificationSettings } from '../reminders/NotificationSettings'

type EditKind = null | 'name' | 'email' | 'family'

/** Usage statistics (Google Analytics) on/off for this device. */
function AnalyticsRow() {
  const { t } = useI18n()
  const [on, setOn] = useState(true)
  useEffect(() => setOn(analyticsEnabled()), [])
  return (
    <div className="flex items-start gap-3 px-4 py-2">
      <BarChart3 size={22} aria-hidden className="mt-3 shrink-0 text-primary" />
      <Checkbox
        className="min-w-0 flex-1"
        label={
          <span>
            <span className="block font-medium text-ink">{t('settings.analytics.label')}</span>
            <span className="block text-sm text-ink-2">{t('settings.analytics.body')}</span>
          </span>
        }
        checked={on}
        onChange={(e) => {
          setAnalyticsEnabled(e.target.checked)
          setOn(e.target.checked)
        }}
      />
    </div>
  )
}

export function SettingsPage() {
  const { t, locale } = useI18n()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const me = useMe()
  const family = useFamily()
  const [edit, setEdit] = useState<EditKind>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const user = me.data?.user
  const usage = useUsage()
  const isAdmin = me.data?.role === 'owner' || me.data?.role === 'admin'

  const savePref = async (patch: Record<string, string>) => {
    try {
      await api.patch('/me', patch)
      await qc.invalidateQueries({ queryKey: qk.me })
    } catch (e) {
      toast.error(errorMessage(e, t))
    }
  }

  const openEdit = (k: EditKind, initial: string) => {
    setValue(initial)
    setError(undefined)
    setEdit(k)
  }

  const submitEdit = async () => {
    setBusy(true)
    setError(undefined)
    try {
      if (edit === 'name') await api.patch('/me', { name: value })
      if (edit === 'email') await api.post('/me/email', { email: value })
      if (edit === 'family') await api.patch('/family', { name: value })
      await qc.invalidateQueries({ queryKey: qk.me })
      await qc.invalidateQueries({ queryKey: qk.family })
      if (edit === 'email') toast.success(t('settings.emailSent'))
      setEdit(null)
    } catch (e) {
      setError(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  const mine = family.data?.members.find((m) => m.id === me.data?.memberId)
  const plus = me.data?.family.planCode !== 'free'

  return (
    <>
      <AppBar title={t('nav.settings')} onBack={() => void navigate({ to: '/app/family' })} />
      <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-5 md:px-6 lg:px-8">
        {/* who you are, at a glance */}
        <section
          aria-label={t('settings.account')}
          className="animate-enter relative flex flex-wrap items-center gap-4 overflow-hidden rounded-panel bg-lilac p-5 text-on-accent md:p-7"
        >
          <span aria-hidden className="absolute -top-16 -right-12 size-48 rounded-full bg-sun/70" />
          {mine ? (
            <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={56} />
          ) : null}
          <div className="relative min-w-0 flex-1">
            <p className="truncate font-heading text-xl font-semibold">{user?.name}</p>
            <p className="text-on-accent/80">
              {user ? formatBdPhone(user.phone, locale) : ''}
              {family.data ? ` · ${family.data.name}` : ''}
            </p>
          </div>
          <Link
            to="/app/settings/plan"
            className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-surface/85 px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface"
          >
            <Crown size={18} aria-hidden />
            {plus ? t('shell.planPlus') : t('shell.planFree')}
          </Link>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <ListGroup title={t('settings.account')}>
              <ListRowButton
                icon={<User size={22} aria-hidden />}
                label={t('settings.name')}
                value={user?.name}
                onClick={() => openEdit('name', user?.name ?? '')}
              />
              <ListRowButton
                icon={<Mail size={22} aria-hidden />}
                label={t('auth.email')}
                description={
                  user?.email
                    ? `${user.email} · ${user.emailVerified ? t('settings.emailVerified') : t('settings.emailUnverified')}`
                    : t('settings.emailNone')
                }
                onClick={() => openEdit('email', user?.email ?? '')}
              />
              <Link to="/app/settings/password" className={listRowClass}>
                <ListRowInner icon={<KeyRound size={22} aria-hidden />} label={t('settings.password')} />
              </Link>
            </ListGroup>

            <section className="space-y-2">
              <h2 className="px-1 font-heading text-md font-semibold text-ink-2">{t('settings.appearance')}</h2>
              <div className="divide-y divide-line rounded-card border border-line bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <p className="font-medium">{t('language.label')}</p>
                  <LanguageToggle className="w-[180px]!" onChanged={(l) => void savePref({ locale: l })} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <p className="font-medium">{t('theme.label')}</p>
                  <SegmentedControl<ThemePref>
                    label={t('theme.label')}
                    size="sm"
                    className="w-full sm:w-[260px]"
                    value={user?.theme ?? 'light'}
                    onChange={(v) => {
                      applyTheme(v)
                      void savePref({ theme: v })
                    }}
                    segments={[
                      { value: 'system', label: t('theme.system') },
                      { value: 'light', label: t('theme.light') },
                      { value: 'dark', label: t('theme.dark') },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <p className="font-medium">{t('settings.textSize')}</p>
                  <SegmentedControl<TextSize>
                    label={t('settings.textSize')}
                    size="sm"
                    className="w-full sm:w-[200px]"
                    value={user?.textSize ?? 'default'}
                    onChange={(v) => {
                      applyTextSize(v)
                      void savePref({ textSize: v })
                    }}
                    segments={[
                      { value: 'default', label: t('settings.textDefault') },
                      { value: 'large', label: t('settings.textLarge') },
                    ]}
                  />
                </div>
              </div>
            </section>

            <NotificationSettings isAdmin={isAdmin} family={family.data} />
          </div>

          <div className="space-y-6">
            <section className="space-y-2">
              <h2 className="px-1 font-heading text-md font-semibold text-ink-2">{t('settings.plan')}</h2>
              <div className="space-y-4 rounded-card border border-line bg-surface p-4">
                {usage.data ? (
                  <>
                    <QuotaMeter
                      label={t('settings.storage')}
                      used={Math.round(usage.data.storageBytes / (1024 * 1024))}
                      limit={Math.round(usage.data.storageLimitBytes / (1024 * 1024))}
                      valueLabel={t('settings.storageUsed', {
                        used: formatBytes(usage.data.storageBytes, locale),
                        limit: formatBytes(usage.data.storageLimitBytes, locale),
                      })}
                    />
                    <QuotaMeter
                      label={t('settings.membersQuota')}
                      used={usage.data.members}
                      limit={usage.data.membersLimit}
                      valueLabel={t('family.memberCount', { n: usage.data.members, max: usage.data.membersLimit })}
                    />
                  </>
                ) : (
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-2.5 w-full rounded-full" />
                    <Skeleton className="h-4 w-1/4" />
                    <Skeleton className="h-2.5 w-full rounded-full" />
                  </div>
                )}
                <Link to="/app/settings/plan" className={cn(listRowClass, '-mx-4 -mb-4 border-t border-line')}>
                  <ListRowInner icon={<Crown size={22} aria-hidden />} label={t('plan.title')} />
                </Link>
              </div>
            </section>

            <ListGroup title={t('settings.privacyData')}>
              <Link to="/app/settings/lock" className={listRowClass}>
                <ListRowInner
                  icon={<LockKeyhole size={22} aria-hidden />}
                  label={t('lock.setup.title')}
                  value={isLockEnabled() ? t('lock.setup.stateOn') : t('lock.setup.stateOff')}
                />
              </Link>
              <Link to="/app/settings/sessions" className={listRowClass}>
                <ListRowInner icon={<MonitorSmartphone size={22} aria-hidden />} label={t('settings.sessions')} />
              </Link>
              <Link to="/app/settings/data" className={listRowClass}>
                <ListRowInner icon={<FileArchive size={22} aria-hidden />} label={t('data.rowLabel')} />
              </Link>
              <AnalyticsRow />
            </ListGroup>

            <ListGroup title={t('nav.family')}>
              {isAdmin ? (
                <ListRowButton
                  icon={<Pencil size={22} aria-hidden />}
                  label={t('settings.familyName')}
                  value={family.data?.name}
                  onClick={() => openEdit('family', family.data?.name ?? '')}
                />
              ) : null}
              <Link to="/app/family" className={listRowClass}>
                <ListRowInner icon={<Users size={22} aria-hidden />} label={t('settings.membersRoles')} />
              </Link>
              <Link to="/app/settings/family" className={listRowClass}>
                <ListRowInner
                  icon={<DoorOpen size={22} aria-hidden />}
                  label={me.data?.role === 'owner' ? t('lifecycle.ownerRow') : t('lifecycle.leaveTitle')}
                />
              </Link>
            </ListGroup>

            {user?.isPlatformAdmin ? (
              <ListGroup title={t('admin.title')}>
                <Link to="/admin" className={listRowClass}>
                  <ListRowInner icon={<Shield size={22} aria-hidden />} label={t('admin.open')} />
                </Link>
              </ListGroup>
            ) : null}

            <ListGroup title={t('settings.about')}>
              <Link to="/privacy" className={listRowClass}>
                <ListRowInner icon={<Shield size={22} aria-hidden />} label={t('legal.privacy')} />
              </Link>
              <Link to="/terms" className={listRowClass}>
                <ListRowInner icon={<FileText size={22} aria-hidden />} label={t('legal.terms')} />
              </Link>
            </ListGroup>
            <InstallPrompt />
            <Button
              variant="destructiveOutline"
              block
              icon={<LogOut size={20} aria-hidden />}
              onClick={() => void logout()}
            >
              {t('auth.logout')}
            </Button>
            <p className="text-center text-sm text-ink-3">
              {t('settings.version')} {formatNumber(1, locale, { minimumFractionDigits: 1 })}
            </p>
          </div>
        </div>
      </div>

      <Sheet
        open={edit !== null}
        onOpenChange={(o) => !o && setEdit(null)}
        title={edit === 'email' ? t('auth.email') : edit === 'family' ? t('settings.familyName') : t('settings.name')}
        footer={
          <Button block loading={busy} loadingLabel={t('action.saving')} onClick={submitEdit}>
            {edit === 'email' ? t('settings.sendVerification') : t('action.save')}
          </Button>
        }
      >
        <TextField
          label={edit === 'email' ? t('auth.email') : edit === 'family' ? t('settings.familyName') : t('settings.name')}
          type={edit === 'email' ? 'email' : 'text'}
          inputMode={edit === 'email' ? 'email' : 'text'}
          autoComplete={edit === 'email' ? 'email' : 'off'}
          hint={edit === 'email' ? t('auth.emailHint') : undefined}
          value={value}
          error={error}
          onChange={(e) => setValue(e.target.value)}
        />
      </Sheet>
    </>
  )
}
