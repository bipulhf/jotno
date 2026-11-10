import { formatBdPhone } from '@jotno/shared/phone'
import { BLOOD_GROUPS, RELATIONS, type Relation } from '@jotno/shared/schemas/family'
import { Copy, Share2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Card } from '~/components/ui/Card'
import { ChoiceChip } from '~/components/ui/Chip'
import { ChipGroup } from '~/components/ui/ChipGroup'
import { Sheet } from '~/components/ui/Sheet'
import { useI18n } from '~/i18n/context'

const COMMON: Relation[] = ['spouse', 'father', 'mother', 'son', 'daughter']

/**
 * Relation chips for the common cases + every other relation: in a sheet, or (`inline`, for use inside a
 * sheet) as more chips right below.
 */
export function RelationPicker({
  value,
  onChange,
  error,
  exclude = [],
  inline = false,
}: {
  value: Relation | null
  onChange: (r: Relation) => void
  error?: string | undefined
  exclude?: Relation[]
  inline?: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const inCommon = value !== null && COMMON.includes(value)
  const others = RELATIONS.filter((r) => r !== 'self' && !COMMON.includes(r) && !exclude.includes(r))
  if (inline) {
    const expanded = open || (value !== null && !inCommon)
    return (
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium text-ink">{t('family.relation')}</legend>
        <div className="flex flex-wrap gap-2">
          {COMMON.filter((r) => !exclude.includes(r)).map((r) => (
            <ChoiceChip key={r} selected={value === r} onClick={() => onChange(r)}>
              {t(`relation.${r}`)}
            </ChoiceChip>
          ))}
          {expanded ? (
            others.map((r) => (
              <ChoiceChip key={r} selected={value === r} onClick={() => onChange(r)}>
                {t(`relation.${r}`)}
              </ChoiceChip>
            ))
          ) : (
            <ChoiceChip selected={false} onClick={() => setOpen(true)}>
              {t('family.moreRelations')}
            </ChoiceChip>
          )}
        </div>
        {error ? (
          <p role="alert" className="text-sm font-medium text-high">
            {error}
          </p>
        ) : null}
      </fieldset>
    )
  }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-medium text-ink">{t('family.relation')}</legend>
      <div className="flex flex-wrap gap-2">
        {COMMON.filter((r) => !exclude.includes(r)).map((r) => (
          <ChoiceChip key={r} selected={value === r} onClick={() => onChange(r)}>
            {t(`relation.${r}`)}
          </ChoiceChip>
        ))}
        <ChoiceChip selected={!inCommon && value !== null} onClick={() => setOpen(true)}>
          {!inCommon && value ? t(`relation.${value}`) : t('family.moreRelations')}
        </ChoiceChip>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-high">
          {error}
        </p>
      ) : null}
      <Sheet open={open} onOpenChange={setOpen} title={t('family.relation')}>
        <ul className="-mx-4">
          {RELATIONS.filter((r) => r !== 'self' && !exclude.includes(r)).map((r) => (
            <li key={r}>
              <button
                type="button"
                aria-pressed={value === r}
                onClick={() => {
                  onChange(r)
                  setOpen(false)
                }}
                className="press flex min-h-14 w-full items-center px-4 text-left font-medium hover:bg-sunken aria-pressed:text-primary"
              >
                {t(`relation.${r}`)}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </fieldset>
  )
}

export function SexPicker({
  value,
  onChange,
}: {
  value: 'male' | 'female' | 'other' | null | undefined
  onChange: (v: 'male' | 'female' | 'other' | null) => void
}) {
  const { t } = useI18n()
  return (
    <ChipGroup
      label={t('family.sex')}
      value={value}
      onChange={onChange}
      options={[
        { value: 'female', label: t('sex.female') },
        { value: 'male', label: t('sex.male') },
        { value: 'other', label: t('sex.other') },
      ]}
    />
  )
}

export function BloodGroupPicker({
  value,
  onChange,
}: {
  value: string | null | undefined
  onChange: (v: (typeof BLOOD_GROUPS)[number]) => void
}) {
  const { t } = useI18n()
  return (
    <fieldset>
      <legend className="mb-2 font-medium text-ink">{t('family.bloodGroup')}</legend>
      <div className="flex flex-wrap gap-2">
        {BLOOD_GROUPS.map((g) => (
          <ChoiceChip key={g} selected={value === g} onClick={() => onChange(g)} className="min-w-14 justify-center">
            {g === 'unknown' ? t('family.bloodUnknown') : g.replace('-', '−')}
          </ChoiceChip>
        ))}
      </div>
    </fieldset>
  )
}

/** "Tell {name}: open jotno.app…" with Copy and Share (Web Share API). */
export function LoginShareHelp({ name, phone }: { name: string; phone: string }) {
  const { t, locale } = useI18n()
  const text = t('family.shareLogin', {
    name,
    phone: formatBdPhone(phone, locale),
    url: typeof window === 'undefined' ? '' : window.location.host,
  })
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  return (
    <Card tone="tinted" className="space-y-3 p-4">
      <p className="text-ink" data-testid="share-text">
        {text}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={18} aria-hidden />}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text)
              toast.success(t('action.copied'))
            } catch {
              toast(t('family.copyFailed'))
            }
          }}
        >
          {t('action.copy')}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          icon={<Share2 size={18} aria-hidden />}
          disabled={!canShare}
          onClick={() => void navigator.share?.({ text }).catch(() => {})}
        >
          {t('action.share')}
        </Button>
      </div>
    </Card>
  )
}
