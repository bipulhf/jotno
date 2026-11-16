import { formatBytes, formatNumber } from '@jotno/shared/format'
import { formatBdPhone } from '@jotno/shared/phone'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import {
  BarChart3,
  Bell,
  Bug,
  Crown,
  DoorOpen,
  FileArchive,
  FileText,
  Info,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  MonitorSmartphone,
  Palette,
  Pencil,
  Shield,
  User,
  Users,
} from 'lucide-react'
import { type ReactNode, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { InstallPrompt } from '~/components/ui/InstallPrompt'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { ListGroup, ListRowButton, ListRowInner, listRowClass } from '~/components/ui/ListRow'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { PageContainer } from '~/components/ui/PageContainer'
import { PasswordField } from '~/components/ui/PasswordField'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { Skeleton } from '~/components/ui/Skeleton'
import { TextField } from '~/components/ui/TextField'
import { useIsDesktop } from '~/hooks/use-media-query'
import { useI18n } from '~/i18n/context'
import { analyticsEnabled, setAnalyticsEnabled } from '~/lib/analytics'
import { api, errorMessage } from '~/lib/api'
import { isLockEnabled } from '~/lib/app-lock'
import { cn } from '~/lib/cn'
import { logout } from '~/lib/logout'
import { qk, useFamily, useMe } from '~/lib/queries'
import { useUsage } from '~/lib/record-queries'
import { applyTextSize, applyTheme, type TextSize, type ThemePref } from '~/lib/theme'
import { openBugReport } from '../feedback/bug-report'
import { NotificationSettings } from '../reminders/NotificationSettings'
import { SettingsNav, type SettingsSection } from './SettingsNav'
import { SettingsSheets, useSettingsSheet } from './SettingsSheets'
import type { SettingsSectionKey } from './settings-sections'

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
  const router = useRouter()
  const qc = useQueryClient()
  const me = useMe()
  const family = useFamily()
  const [edit, setEdit] = useState<EditKind>(null)
  const [value, setValue] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const sheets = useSettingsSheet()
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
    setEmailPassword('')
    setError(undefined)
    setEdit(k)
  }

  const submitEdit = async () => {
    setBusy(true)
    setError(undefined)
    try {
      if (edit === 'name') await api.patch('/me', { name: value })
      if (edit === 'email') await api.post('/me/email', { email: value, password: emailPassword })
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
  const search = useSearch({ from: '/app/settings/' })
  const isDesktop = useIsDesktop()
  const sections: SettingsSection[] = [
    { key: 'account', label: t('settings.account'), icon: User, value: user?.name },
    { key: 'plan', label: t('settings.plan'), icon: Crown, value: plus ? t('shell.planPlus') : t('shell.planFree') },
    {
      key: 'appearance',
      label: t('settings.appearance'),
      icon: Palette,
      value: locale === 'bn' ? 'বাংলা' : 'English',
    },
    { key: 'notifications', label: t('reminders.settings.title'), icon: Bell },
    { key: 'privacy', label: t('settings.privacyData'), icon: LockKeyhole },
    { key: 'family', label: t('nav.family'), icon: Users, value: family.data?.name },
    ...(user?.isPlatformAdmin ? [{ key: 'admin' as const, label: t('admin.title'), icon: Shield }] : []),
    { key: 'about', label: t('settings.about'), icon: Info },
  ]
  // laptops always show one section (Account first); phones and tablets start from the list of sections
  const asked = sections.some((s) => s.key === search.section) ? search.section : undefined
  const current: SettingsSectionKey | undefined = asked ?? (isDesktop ? 'account' : undefined)
  const currentLabel = sections.find((s) => s.key === current)?.label
  const phoneSection = isDesktop ? undefined : current

  const planName = plus ? t('shell.planPlus') : t('shell.planFree')
  const logoutLabel = t('auth.logout')

  const body = (key: SettingsSectionKey): ReactNode => {
    switch (key) {
      case 'account':
        return (
          <ListGroup>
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
            <ListRowButton
              icon={<KeyRound size={22} aria-hidden />}
              label={t('settings.password')}
              onClick={() => sheets.open('password')}
            />
          </ListGroup>
        )
      case 'plan':
        return (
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
              <ListRowInner icon={<Crown size={22} aria-hidden />} label={t('plan.title')} value={planName} />
            </Link>
          </div>
        )
      case 'appearance':
        return (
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
        )
      case 'notifications':
        return <NotificationSettings isAdmin={isAdmin} family={family.data} showTitle={false} />
      case 'privacy':
        return (
          <ListGroup>
            <ListRowButton
              icon={<LockKeyhole size={22} aria-hidden />}
              label={t('lock.setup.title')}
              value={isLockEnabled() ? t('lock.setup.stateOn') : t('lock.setup.stateOff')}
              onClick={() => sheets.open('lock')}
            />
            <ListRowButton
              icon={<MonitorSmartphone size={22} aria-hidden />}
              label={t('settings.sessions')}
              onClick={() => sheets.open('sessions')}
            />
            <Link to="/app/settings/data" className={listRowClass}>
              <ListRowInner icon={<FileArchive size={22} aria-hidden />} label={t('data.rowLabel')} />
            </Link>
            <AnalyticsRow />
          </ListGroup>
        )
      case 'family':
        return (
          <ListGroup>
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
        )
      case 'admin':
        return (
          <ListGroup>
            <Link to="/admin" className={listRowClass}>
              <ListRowInner icon={<Shield size={22} aria-hidden />} label={t('admin.open')} />
            </Link>
          </ListGroup>
        )
      case 'about':
        return (
          <div className="space-y-6">
            <ListGroup>
              <Link to="/privacy" className={listRowClass}>
                <ListRowInner icon={<Shield size={22} aria-hidden />} label={t('legal.privacy')} />
              </Link>
              <Link to="/terms" className={listRowClass}>
                <ListRowInner icon={<FileText size={22} aria-hidden />} label={t('legal.terms')} />
              </Link>
              <ListRowButton
                icon={<Bug size={22} aria-hidden />}
                label={t('bug.row')}
                onClick={() => openBugReport()}
              />
            </ListGroup>
            <InstallPrompt />
            <p className="text-sm text-ink-2">
              {t('settings.version')} {formatNumber(1, locale, { minimumFractionDigits: 1 })}
            </p>
          </div>
        )
    }
  }

  return (
    <>
      <AppBar
        title={phoneSection ? (currentLabel ?? t('nav.settings')) : t('nav.settings')}
        onBack={() => {
          if (!phoneSection) return void navigate({ to: '/app/family' })
          if (router.history.length > 1) router.history.back()
          else void navigate({ to: '/app/settings', search: {} })
        }}
      />
      {isDesktop ? (
        // laptop: the sections on the left, only the chosen one on the right
        <div className="grid w-full grid-cols-[232px_minmax(0,1fr)] gap-12 px-10 pt-2 pb-10">
          <aside className="sticky top-20 space-y-5 self-start">
            <div className="flex items-center gap-3 px-1">
              {mine ? (
                <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={40} />
              ) : null}
              <div className="min-w-0 text-sm leading-tight">
                <p className="truncate font-semibold text-ink">{user?.name}</p>
                <p className="truncate text-ink-2">{user ? formatBdPhone(user.phone, locale) : ''}</p>
              </div>
            </div>
            <SettingsNav sections={sections} current={current} variant="side" />
            <button
              type="button"
              onClick={() => void logout()}
              className="press flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-high transition-colors hover:bg-high-bg"
            >
              <LogOut size={18} aria-hidden />
              {logoutLabel}
            </button>
          </aside>
          <section aria-labelledby="settings-section-h" className="min-w-0 max-w-2xl space-y-5">
            <h2 id="settings-section-h" className="font-heading text-xl font-semibold tracking-tight">
              {currentLabel}
            </h2>
            {current ? body(current) : null}
          </section>
        </div>
      ) : phoneSection ? (
        <PageContainer className="space-y-6">{body(phoneSection)}</PageContainer>
      ) : (
        // phones and tablets: who you are, then the sections as a list; each opens its own screen
        <PageContainer className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            {mine ? (
              <MemberAvatar name={mine.name} colorIndex={mine.colorIndex} photoUrl={mine.photoUrl} size={56} />
            ) : null}
            <div className="min-w-0 flex-1 basis-40">
              <p className="font-heading text-xl font-semibold tracking-tight break-words">{user?.name}</p>
              <p className="text-ink-2">
                {user ? formatBdPhone(user.phone, locale) : ''}
                {family.data ? ` · ${family.data.name}` : ''}
              </p>
            </div>
          </div>
          <SettingsNav sections={sections} variant="list" />
          <Button
            variant="destructiveOutline"
            block
            icon={<LogOut size={20} aria-hidden />}
            onClick={() => void logout()}
          >
            {logoutLabel}
          </Button>
        </PageContainer>
      )}

      <SettingsSheets sheet={sheets.sheet} close={sheets.close} />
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
        {edit === 'email' ? (
          <PasswordField
            className="mt-4"
            label={t('settings.emailPassword')}
            hint={t('settings.emailPasswordHint')}
            autoComplete="current-password"
            value={emailPassword}
            onChange={(e) => setEmailPassword(e.target.value)}
          />
        ) : null}
      </Sheet>
    </>
  )
}
