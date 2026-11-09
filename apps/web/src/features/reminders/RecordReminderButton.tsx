import type { RecordDetailDto } from '@jotno/shared/types/records'
import { BellPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '~/components/ui/Button'
import { useT } from '~/i18n/context'
import { ReminderSetupSheet, remindable, type SetupMedicine } from './ReminderSetupSheet'

const toSetup = (r: RecordDetailDto): SetupMedicine[] =>
  r.medicines.map((m) => ({
    id: m.id,
    name: m.brand ? `${m.brand}${m.strength ? ` ${m.strength}` : ''}` : m.rawText,
    dosePattern: m.dosePattern,
    endDate: m.endDate,
    isContinuing: m.isContinuing,
    stoppedOn: m.stoppedOn,
    timing: m.timing,
  }))

/** "Set reminders" on a prescription (02 §6.6) when it has medicines with times or a future follow-up. */
export function RecordReminderButton({ r }: { r: RecordDetailDto }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const meds = toSetup(r)
  const due = r.details.followUp?.dueDate ?? null
  const followUp = due && due > new Date().toISOString().slice(0, 10) ? { dueDate: due } : null
  if (!r.canEdit || (!meds.some((m) => remindable(m)) && !followUp)) return null
  return (
    <>
      <Button variant="secondary" block icon={<BellPlus size={20} aria-hidden />} onClick={() => setOpen(true)}>
        {t('reminders.set')}
      </Button>
      <ReminderSetupSheet
        open={open}
        onOpenChange={setOpen}
        recordId={r.id}
        memberId={r.memberId}
        medicines={meds}
        followUp={followUp}
      />
    </>
  )
}
