import { createFileRoute, notFound } from '@tanstack/react-router'
import { Camera, Download, Lock, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppBar } from '~/components/ui/AppBar'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { Checkbox } from '~/components/ui/Checkbox'
import { AllergyChip, Chip, ChoiceChip, ConditionChip } from '~/components/ui/Chip'
import { CitationChip } from '~/components/ui/CitationChip'
import { ConfirmSheet, TypedConfirmSheet } from '~/components/ui/ConfirmSheet'
import { EmptyState } from '~/components/ui/EmptyState'
import { ErrorState } from '~/components/ui/ErrorState'
import { FlagPill } from '~/components/ui/FlagPill'
import { InstallPrompt } from '~/components/ui/InstallPrompt'
import { LanguageToggle } from '~/components/ui/LanguageToggle'
import { ListGroup, ListRowButton } from '~/components/ui/ListRow'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { MemberStrip } from '~/components/ui/MemberStrip'
import { OfflineBanner } from '~/components/ui/OfflineBanner'
import { OverflowMenu } from '~/components/ui/OverflowMenu'
import { PasswordField } from '~/components/ui/PasswordField'
import { PhoneField } from '~/components/ui/PhoneField'
import { PinPad } from '~/components/ui/PinPad'
import { QuotaMeter } from '~/components/ui/QuotaMeter'
import { RecordCard } from '~/components/ui/RecordCard'
import { SegmentedControl } from '~/components/ui/SegmentedControl'
import { Sheet } from '~/components/ui/Sheet'
import { ListSkeleton } from '~/components/ui/Skeleton'
import { TextArea } from '~/components/ui/TextArea'
import { TextField } from '~/components/ui/TextField'
import { TimelineGroup } from '~/components/ui/TimelineGroup'
import { useI18n } from '~/i18n/context'
import { applyTheme, getThemePref, type ThemePref } from '~/lib/theme'

const devUiEnabled = import.meta.env.DEV || import.meta.env.VITE_DEV_UI === '1'

export const Route = createFileRoute('/dev/ui')({
  ssr: false,
  beforeLoad: () => {
    if (!devUiEnabled) throw notFound()
  },
  component: DevUi,
})

const MEMBERS = [
  { id: 'm1', name: 'Bipul', colorIndex: 0 },
  { id: 'm2', name: 'Nusrat', colorIndex: 1 },
  { id: 'm3', name: 'আব্বু', colorIndex: 2 },
  { id: 'm4', name: 'আম্মু', colorIndex: 3 },
  { id: 'm5', name: 'Ayaan', colorIndex: 4 },
  { id: 'm6', name: 'Rafi', colorIndex: 9 },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function DevUi() {
  const { t } = useI18n()
  const [member, setMember] = useState<string | null>(null)
  const [seg, setSeg] = useState<'chat' | 'results'>('chat')
  const [chips, setChips] = useState<string[]>(['fever'])
  const [sheet, setSheet] = useState<'none' | 'sheet' | 'confirm' | 'typed'>('none')
  const [pinError, setPinError] = useState(0)
  const [theme, setTheme] = useState<ThemePref>(() => (typeof window === 'undefined' ? 'system' : getThemePref()))
  const s = (k: string) => t(`dev.s.${k}`)

  return (
    <div className="min-h-dvh">
      <AppBar
        title={t('dev.title')}
        overflow={
          <OverflowMenu
            items={[
              {
                key: 'dl',
                label: s('download'),
                icon: <Download size={20} aria-hidden />,
                onSelect: () => toast(s('toast')),
              },
              {
                key: 'del',
                label: t('action.delete'),
                icon: <Trash2 size={20} aria-hidden />,
                destructive: true,
                onSelect: () => setSheet('confirm'),
              },
            ]}
          />
        }
      />
      <OfflineBanner forceOffline />
      <main id="main" className="mx-auto max-w-[720px] space-y-8 px-4 py-6 pb-24">
        <Section title={s('language')}>
          <LanguageToggle />
          <SegmentedControl<ThemePref>
            label={t('theme.label')}
            value={theme}
            onChange={(v) => {
              setTheme(v)
              applyTheme(v)
            }}
            segments={[
              { value: 'system', label: t('theme.system') },
              { value: 'light', label: t('theme.light') },
              { value: 'dark', label: t('theme.dark') },
            ]}
          />
        </Section>

        <Section title={s('buttons')}>
          <div className="flex flex-wrap gap-2">
            <Button>{t('action.save')}</Button>
            <Button variant="secondary">{t('action.edit')}</Button>
            <Button variant="ghost">{t('action.seeAll')}</Button>
            <Button variant="destructive">{t('action.delete')}</Button>
            <Button size="sm" icon={<Camera size={18} aria-hidden />}>
              {s('scan')}
            </Button>
            <Button loading loadingLabel={t('action.saving')}>
              {t('action.save')}
            </Button>
          </div>
          <Button
            block
            onClick={() => toast.success(s('toast'), { action: { label: t('action.undo'), onClick: () => {} } })}
          >
            {s('primaryBlock')}
          </Button>
        </Section>

        <Section title={s('forms')}>
          <TextField label={s('nameLabel')} placeholder="Nusrat Jahan" autoComplete="name" />
          <PhoneField label={s('phoneLabel')} placeholder="01712-345678" />
          <PasswordField
            label={s('passwordLabel')}
            autoComplete="new-password"
            strength={{ level: 3, label: s('strong') }}
          />
          <TextField label={s('nameLabel')} error={t('errors.PHONE_INVALID')} defaultValue="0171" />
          <TextArea label={s('notes')} optionalLabel={s('optional')} />
          <Checkbox label={s('consent')} />
          <div className="flex flex-wrap gap-2">
            {['fever', 'cough', 'headache'].map((c) => (
              <ChoiceChip
                key={c}
                selected={chips.includes(c)}
                onClick={() => setChips((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}
              >
                {s(c)}
              </ChoiceChip>
            ))}
          </div>
          <SegmentedControl
            label={s('mode')}
            value={seg}
            onChange={setSeg}
            segments={[
              { value: 'chat', label: s('chat') },
              { value: 'results', label: s('results') },
            ]}
          />
        </Section>

        <Section title={s('members')}>
          <MemberStrip label={t('member.pickMember')} members={MEMBERS} value={member} onChange={setMember} />
          <div className="flex items-end gap-3">
            {([24, 32, 40, 56, 88] as const).map((size, i) => (
              <MemberAvatar key={size} name={MEMBERS[i]?.name ?? 'X'} colorIndex={i} size={size} />
            ))}
          </div>
        </Section>

        <Section title={s('chips')}>
          <div className="flex flex-wrap gap-2">
            <AllergyChip name="Penicillin" severity={s('severe')} />
            <ConditionChip name={s('diabetes')} />
            <Chip variant="private">{t('member.private')}</Chip>
            <Chip variant="needsCheck">{t('member.needsCheck')}</Chip>
            <Chip variant="episode">{s('episode')}</Chip>
          </div>
          <div className="flex flex-wrap gap-2">
            <FlagPill flag="high" />
            <FlagPill flag="low" />
            <FlagPill flag="normal" />
            <FlagPill flag="unknown" />
          </div>
          <div className="flex flex-wrap gap-2">
            <CitationChip kind="test_report" label={s('citation')} onOpen={() => toast(s('toast'))} />
            <CitationChip kind="prescription" label={t('dev.sampleTitle')} onOpen={() => toast(s('toast'))} />
          </div>
        </Section>

        <Section title={s('records')}>
          <TimelineGroup label={s('month')}>
            <RecordCard
              kind="prescription"
              title={t('dev.sampleTitle')}
              memberName="আম্মু"
              colorIndex={3}
              dateLabel={s('date')}
              meta={t('dev.sampleMeta')}
              episode={s('episode')}
            />
            <RecordCard
              kind="test_report"
              title="HbA1c, FBS — Popular Diagnostic"
              memberName="Bipul"
              colorIndex={0}
              dateLabel={s('date')}
              needsCheckLabel={t('member.needsCheck')}
            />
            <RecordCard
              kind="pharmacy_entry"
              title="Napa Extra 500 mg + 65 mg"
              memberName="Rafi"
              colorIndex={9}
              dateLabel={s('date')}
              privateLabel={t('member.private')}
              variant="compact"
            />
          </TimelineGroup>
        </Section>

        <Section title={s('states')}>
          <QuotaMeter label={s('aiReads')} used={18} limit={20} />
          <EmptyState
            icon={<Camera size={28} aria-hidden />}
            title={t('empty.recordsTitle')}
            body={t('empty.recordsBody')}
            action={<Button block>{t('empty.recordsAction')}</Button>}
          />
          <ErrorState onRetry={() => toast(s('toast'))} />
          <ListSkeleton rows={2} label={t('state.loading')} />
          <InstallPrompt forceVisible />
          <Card tone="tinted" className="p-4">
            <ListGroup>
              <ListRowButton
                icon={<Lock size={22} aria-hidden />}
                label={s('appLock')}
                value={s('on')}
                onClick={() => {}}
              />
              <ListRowButton
                icon={<Trash2 size={22} aria-hidden />}
                label={t('action.delete')}
                tone="danger"
                onClick={() => setSheet('typed')}
              />
            </ListGroup>
          </Card>
        </Section>

        <Section title={s('sheets')}>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setSheet('sheet')}>
              {s('openSheet')}
            </Button>
            <Button variant="destructiveOutline" onClick={() => setSheet('confirm')}>
              {t('action.delete')}
            </Button>
          </div>
        </Section>

        <Section title={s('pin')}>
          <PinPad
            length={4}
            onComplete={() => setPinError((n) => n + 1)}
            errorKey={pinError}
            onBiometric={() => {}}
            biometricLabel={s('biometric')}
          />
        </Section>
      </main>

      <Sheet
        open={sheet === 'sheet'}
        onOpenChange={(o) => setSheet(o ? 'sheet' : 'none')}
        title={s('openSheet')}
        footer={
          <Button block onClick={() => setSheet('none')}>
            {t('action.done')}
          </Button>
        }
      >
        <p className="text-ink-2">{t('app.tagline')}</p>
      </Sheet>
      <ConfirmSheet
        open={sheet === 'confirm'}
        onOpenChange={(o) => setSheet(o ? 'confirm' : 'none')}
        title={s('deleteTitle')}
        body={s('deleteBody')}
        confirmLabel={t('action.delete')}
        destructive
        onConfirm={() => setSheet('none')}
      />
      <TypedConfirmSheet
        open={sheet === 'typed'}
        onOpenChange={(o) => setSheet(o ? 'typed' : 'none')}
        title={s('deleteTitle')}
        body={s('deleteBody')}
        confirmLabel={t('action.delete')}
        typedWord="Ayaan"
        onConfirm={() => setSheet('none')}
      />
    </div>
  )
}
