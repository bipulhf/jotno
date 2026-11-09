import { useState } from 'react'
import { useI18n } from '~/i18n/context'
import { Button } from './Button'
import { Sheet } from './Sheet'
import { TextField } from './TextField'

export type ConfirmSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** Plain consequence text. */
  body: string
  confirmLabel: string
  destructive?: boolean
  onConfirm: () => Promise<void> | void
  /** When set, the user must type this word (delete family/account, remove profile member). */
  typedWord?: string
  extra?: React.ReactNode
}

export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive,
  onConfirm,
  typedWord,
  extra,
}: ConfirmSheetProps) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [typed, setTyped] = useState('')
  const typedOk = !typedWord || typed.trim().toLowerCase() === typedWord.trim().toLowerCase()
  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        if (!o) setTyped('')
        onOpenChange(o)
      }}
      title={title}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" block onClick={() => onOpenChange(false)} disabled={busy}>
            {t('action.cancel')}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            block
            loading={busy}
            disabled={!typedOk}
            onClick={async () => {
              setBusy(true)
              try {
                await onConfirm()
              } finally {
                setBusy(false)
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-ink">{body}</p>
      {extra}
      {typedWord ? (
        <TextField
          className="mt-4"
          label={t('confirmSheet.typeToConfirm', { word: typedWord })}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
        />
      ) : null}
    </Sheet>
  )
}

/** Typed confirmation variant (delete family, delete account, remove profile-only member). */
export function TypedConfirmSheet(props: ConfirmSheetProps & { typedWord: string }) {
  return <ConfirmSheet {...props} destructive />
}
