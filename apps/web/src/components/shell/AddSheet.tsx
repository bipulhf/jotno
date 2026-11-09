import { Camera, PenLine, ShoppingBag, Syringe, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { Sheet } from '~/components/ui/Sheet'
import { useT } from '~/i18n/context'

export type AddAction = 'scan' | 'upload' | 'pharmacy' | 'manual' | 'vaccine'

const ROWS: { key: AddAction; icon: ReactNode }[] = [
  { key: 'scan', icon: <Camera size={24} aria-hidden /> },
  { key: 'upload', icon: <Upload size={24} aria-hidden /> },
  { key: 'pharmacy', icon: <ShoppingBag size={24} aria-hidden /> },
  { key: 'manual', icon: <PenLine size={24} aria-hidden /> },
  { key: 'vaccine', icon: <Syringe size={24} aria-hidden /> },
]

/** The "＋" sheet: five large rows. The member strip sits on top once members exist. */
export function AddSheet({
  open,
  onOpenChange,
  onPick,
  memberPicker,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onPick: (a: AddAction) => void
  memberPicker?: ReactNode
}) {
  const t = useT()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t('add.title')}>
      {memberPicker}
      <ul className="-mx-4 mt-1">
        {ROWS.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              onClick={() => onPick(r.key)}
              className="press flex min-h-[72px] w-full items-center gap-4 px-4 py-2 text-left hover:bg-sunken"
            >
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-card bg-tint text-primary">
                {r.icon}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-ink">{t(`add.${r.key}.title`)}</span>
                <span className="block text-sm text-ink-2">{t(`add.${r.key}.body`)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
