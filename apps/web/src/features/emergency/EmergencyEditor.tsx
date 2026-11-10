import type { EmergencyCardDto, EmergencyContact } from '@jotno/shared/types/sharing'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '~/components/ui/Button'
import { Checkbox } from '~/components/ui/Checkbox'
import { IconButton } from '~/components/ui/IconButton'
import { Sheet } from '~/components/ui/Sheet'
import { TextArea } from '~/components/ui/TextArea'
import { TextField } from '~/components/ui/TextField'
import { useI18n } from '~/i18n/context'
import { ApiError, api, errorMessage } from '~/lib/api'
import { ek } from './queries'

const EMPTY: EmergencyContact = { name: '', relation: '', phone: '' }

/** Edit the card (01 §10): up to 3 contacts, a note, photo on/off, own medicine list. */
export function EmergencyEditor({
  card,
  open,
  onOpenChange,
}: {
  card: EmergencyCardDto
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  const { t } = useI18n()
  const qc = useQueryClient()
  const [contacts, setContacts] = useState<EmergencyContact[]>([])
  const [note, setNote] = useState('')
  const [showPhoto, setShowPhoto] = useState(false)
  const [own, setOwn] = useState(false)
  const [meds, setMeds] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset each time the sheet opens
  useEffect(() => {
    if (!open) return
    setContacts(card.contacts.length ? card.contacts : [EMPTY])
    setNote(card.note ?? '')
    setShowPhoto(card.showPhoto)
    setOwn(card.medicinesOverridden)
    setMeds(card.medicines.join('\n'))
    setErrors({})
  }, [open])

  const setContact = (i: number, patch: Partial<EmergencyContact>) =>
    setContacts((cs) => cs.map((c, n) => (n === i ? { ...c, ...patch } : c)))

  const save = async () => {
    const filled = contacts.filter((c) => c.name.trim() || c.phone.trim())
    const errs: Record<string, string> = {}
    filled.forEach((c) => {
      const i = contacts.indexOf(c)
      if (!c.name.trim()) errs[`name${i}`] = t('emergency.edit.nameNeeded')
      if (!c.phone.trim()) errs[`phone${i}`] = t('emergency.edit.phoneNeeded')
    })
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      const saved = await api.patch<EmergencyCardDto>(`/members/${card.memberId}/emergency`, {
        contacts: filled.map((c) => ({ name: c.name.trim(), relation: c.relation.trim(), phone: c.phone.trim() })),
        note: note.trim() || null,
        showPhoto,
        medicinesOverride: own
          ? meds
              .split('\n')
              .map((m) => m.trim())
              .filter(Boolean)
          : null,
      })
      qc.setQueryData(ek.card(card.memberId), saved)
      await qc.invalidateQueries({ queryKey: ek.all })
      toast.success(t('emergency.edit.saved'))
      onOpenChange(false)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'PHONE_INVALID') setErrors({ phone: t('emergency.edit.phoneInvalid') })
      toast.error(errorMessage(e, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('emergency.edit.title')}
      size="full"
      footer={
        <Button block loading={busy} loadingLabel={t('action.saving')} onClick={() => void save()}>
          {t('action.save')}
        </Button>
      }
    >
      <div className="space-y-6">
        <fieldset className="min-w-0 space-y-4">
          <legend className="mb-1 font-heading text-md font-semibold">{t('emergency.edit.contacts')}</legend>
          <p className="text-sm text-ink-2">{t('emergency.edit.contactsHint')}</p>
          {contacts.map((c, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: rows are positional and have no id yet
            <div key={i} className="space-y-3 rounded-card border border-line p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">{t('emergency.edit.contactN', { n: i + 1 })}</p>
                {contacts.length > 1 ? (
                  <IconButton
                    label={t('emergency.edit.removeContact', { n: i + 1 })}
                    icon={<Trash2 size={20} aria-hidden />}
                    onClick={() => setContacts((cs) => cs.filter((_, n) => n !== i))}
                  />
                ) : null}
              </div>
              <TextField
                label={t('emergency.edit.name')}
                value={c.name}
                error={errors[`name${i}`]}
                autoComplete="off"
                onChange={(e) => setContact(i, { name: e.target.value })}
              />
              <TextField
                label={t('emergency.edit.relation')}
                optionalLabel={t('common.optional')}
                value={c.relation}
                onChange={(e) => setContact(i, { relation: e.target.value })}
              />
              <TextField
                label={t('emergency.edit.phone')}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={c.phone}
                error={errors[`phone${i}`] ?? (i === 0 ? errors.phone : undefined)}
                onChange={(e) => setContact(i, { phone: e.target.value })}
              />
            </div>
          ))}
          {contacts.length < 3 ? (
            <Button
              variant="ghost"
              icon={<Plus size={20} aria-hidden />}
              onClick={() => setContacts([...contacts, EMPTY])}
            >
              {t('emergency.edit.addContact')}
            </Button>
          ) : null}
        </fieldset>
        <TextArea
          label={t('emergency.edit.note')}
          optionalLabel={t('common.optional')}
          hint={t('emergency.edit.noteHint')}
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
        />
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-1 font-heading text-md font-semibold">{t('emergency.edit.medicines')}</legend>
          <Checkbox label={t('emergency.edit.ownList')} checked={own} onChange={(e) => setOwn(e.target.checked)} />
          {own ? (
            <TextArea
              label={t('emergency.edit.medList')}
              hint={t('emergency.edit.medListHint')}
              value={meds}
              rows={4}
              onChange={(e) => setMeds(e.target.value)}
            />
          ) : (
            <p className="text-sm text-ink-2">{t('emergency.edit.autoMeds')}</p>
          )}
        </fieldset>
        <Checkbox
          label={
            <span>
              <span className="block">{t('emergency.edit.photo')}</span>
              <span className="block text-sm text-ink-2">{t('emergency.edit.photoHint')}</span>
            </span>
          }
          checked={showPhoto}
          onChange={(e) => setShowPhoto(e.target.checked)}
        />
      </div>
    </Sheet>
  )
}
