import type { RecordType } from '@jotno/shared/schemas/records'
import type { MemberDto } from '@jotno/shared/types/api'
import { Check, ChevronDown, Users } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { MemberAvatar } from '~/components/ui/MemberAvatar'
import { RECORD_ICON } from '~/components/ui/RecordCard'
import { Sheet } from '~/components/ui/Sheet'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'

export const RECORD_TYPES: RecordType[] = [
  'prescription',
  'test_report',
  'bill',
  'pharmacy_entry',
  'vaccination',
  'other',
]

type Members = Pick<MemberDto, 'id' | 'name' | 'colorIndex' | 'photoUrl'>[]

function Who({ m, size = 32 }: { m: Members[number] | null; size?: 24 | 32 | 40 }) {
  if (m) return <MemberAvatar name={m.name} colorIndex={m.colorIndex} photoUrl={m.photoUrl} size={size} />
  const px = size === 24 ? 'size-6' : size === 32 ? 'size-8' : 'size-10'
  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-sunken text-ink', px)}>
      <Users size={size === 24 ? 14 : 18} aria-hidden />
    </span>
  )
}

/** Phone and tablet: one chip shows whose records these are; it opens a sheet to pick another person. */
export function MemberFilterChip({
  members,
  value,
  onChange,
}: {
  members: Members
  value: string | null
  onChange: (id: string | null) => void
}) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const current = members.find((m) => m.id === value) ?? null
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${t('home.filterByMember')}: ${current?.name ?? t('member.everyone')}`}
        className="press inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-surface py-1 pr-3 pl-1.5 text-sm font-semibold text-ink border border-line"
      >
        <Who m={current} />
        <span className="max-w-[9rem] truncate">{current?.name ?? t('member.everyone')}</span>
        <ChevronDown size={16} aria-hidden className="text-ink-2" />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('home.filterByMember')}>
        <MemberRadioList
          members={members}
          value={value}
          onChange={(id) => {
            onChange(id)
            setOpen(false)
          }}
        />
      </Sheet>
    </>
  )
}

function RadioRow({
  selected,
  onClick,
  icon,
  children,
  trailing,
}: {
  selected: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
  trailing?: ReactNode
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: custom radio with avatar content
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'press flex min-h-12 w-full items-center gap-3 rounded-2xl px-2.5 text-left transition-colors',
        selected ? 'bg-ink/6 font-semibold text-ink' : 'text-ink-2 hover:bg-ink/5 hover:text-ink',
      )}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {trailing}
    </button>
  )
}

/** Everyone, then each member, as a radio list (the sheet on phones, the filter column on laptops). */
export function MemberRadioList({
  members,
  value,
  onChange,
  inSheet = true,
}: {
  members: Members
  value: string | null
  onChange: (id: string | null) => void
  inSheet?: boolean
}) {
  const t = useT()
  return (
    <div
      role="radiogroup"
      aria-label={t('home.filterByMember')}
      className={cn('flex flex-col gap-1', inSheet && '-mx-2')}
    >
      {[null, ...members].map((m) => (
        <RadioRow
          key={m?.id ?? 'everyone'}
          selected={(m?.id ?? null) === value}
          onClick={() => onChange(m?.id ?? null)}
          icon={<Who m={m} />}
          trailing={
            inSheet && (m?.id ?? null) === value ? <Check size={20} aria-hidden className="text-primary" /> : null
          }
        >
          {m?.name ?? t('member.everyone')}
        </RadioRow>
      ))}
    </div>
  )
}

/** Laptop: kind of paper as a radio list with icons. */
export function TypeRadioList({
  value,
  onChange,
}: {
  value: RecordType | undefined
  onChange: (type: RecordType | undefined) => void
}) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={t('records.filterType')} className="flex flex-col gap-1">
      <RadioRow
        selected={!value}
        onClick={() => onChange(undefined)}
        icon={<span className="inline-flex size-8 shrink-0" />}
      >
        {t('records.allTypes')}
      </RadioRow>
      {RECORD_TYPES.map((ty) => {
        const Icon = RECORD_ICON[ty]
        return (
          <RadioRow
            key={ty}
            selected={value === ty}
            onClick={() => onChange(value === ty ? undefined : ty)}
            icon={
              <span className="inline-flex size-8 shrink-0 items-center justify-center">
                <Icon size={18} aria-hidden />
              </span>
            }
          >
            {t(`records.typePlural.${ty}`)}
          </RadioRow>
        )
      })}
    </div>
  )
}

/** One sideways row: All, then each kind of paper. The chosen one is filled in ink. */
export function TypeChips({
  value,
  onChange,
  lead,
}: {
  value: RecordType | undefined
  onChange: (type: RecordType | undefined) => void
  /** Shown first in the same row (the member chip). */
  lead?: ReactNode
}) {
  const t = useT()
  const chip = (selected: boolean) =>
    cn(
      'press inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors',
      selected
        ? 'border-ink bg-ink text-bg'
        : 'border-line bg-surface text-ink-2 hover:border-line-strong/60 hover:text-ink',
    )
  return (
    <div className="-mx-4 flex min-w-0 items-center gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:-mx-6 md:px-6 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
      {lead}
      <fieldset className="flex shrink-0 gap-2">
        <legend className="sr-only">{t('records.filterType')}</legend>
        <button type="button" aria-pressed={!value} onClick={() => onChange(undefined)} className={chip(!value)}>
          {t('records.allTypes')}
        </button>
        {RECORD_TYPES.map((ty) => (
          <button
            key={ty}
            type="button"
            aria-pressed={value === ty}
            onClick={() => onChange(value === ty ? undefined : ty)}
            className={chip(value === ty)}
          >
            {t(`records.typePlural.${ty}`)}
          </button>
        ))}
      </fieldset>
    </div>
  )
}
