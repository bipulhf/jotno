import { toBanglaDigits } from '@jotno/shared/digits'
import { Delete, Fingerprint } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useI18n } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { haptic } from '~/lib/haptics'

export type PinPadProps = {
  length: number
  onComplete: (pin: string) => void
  /** Increment to clear and shake (wrong PIN). */
  errorKey?: number
  onBiometric?: (() => void) | undefined
  biometricLabel?: string
  disabled?: boolean
}

/** 3×4 big-key PIN pad with dots; keyboard digits work on desktop. */
export function PinPad({ length, onComplete, errorKey = 0, onBiometric, biometricLabel, disabled }: PinPadProps) {
  const { t, locale } = useI18n()
  const [pin, setPin] = useState('')
  const [shake, setShake] = useState(false)

  useEffect(() => {
    if (errorKey === 0) return
    setPin('')
    setShake(true)
    haptic([30, 40, 30])
    const id = setTimeout(() => setShake(false), 400)
    return () => clearTimeout(id)
  }, [errorKey])

  const press = (d: string) => {
    if (disabled) return
    haptic(10)
    setPin((p) => {
      if (p.length >= length) return p
      const next = p + d
      if (next.length === length) setTimeout(() => onComplete(next), 60)
      return next
    })
  }
  const back = () => setPin((p) => p.slice(0, -1))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const digitLabel = (d: string) => (locale === 'bn' ? toBanglaDigits(d) : d)
  const keyClass =
    'press flex size-16 items-center justify-center rounded-full border border-line bg-sunken font-body text-2xl font-semibold text-ink hover:bg-tint active:bg-tint disabled:bg-transparent disabled:text-ink-3'

  return (
    <div className="flex flex-col items-center gap-8">
      <div
        role="status"
        aria-label={t('pin.digitsEntered', { count: pin.length })}
        className={cn('flex gap-4', shake && 'animate-[jt-shake_0.35s_ease-in-out]')}
      >
        {Array.from({ length }, (_, i) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed dots
            key={i}
            className={cn(
              'size-4 rounded-full border-2 border-primary',
              i < pin.length ? 'bg-primary' : 'bg-transparent',
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-x-8 gap-y-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" className={keyClass} onClick={() => press(d)} disabled={disabled}>
            {digitLabel(d)}
          </button>
        ))}
        {onBiometric ? (
          <button type="button" className={keyClass} onClick={onBiometric} aria-label={biometricLabel}>
            <Fingerprint size={28} aria-hidden />
          </button>
        ) : (
          <span />
        )}
        <button type="button" className={keyClass} onClick={() => press('0')} disabled={disabled}>
          {digitLabel('0')}
        </button>
        <button
          type="button"
          className={keyClass}
          onClick={back}
          aria-label={t('pin.delete')}
          disabled={disabled || pin.length === 0}
        >
          <Delete size={26} aria-hidden />
        </button>
      </div>
    </div>
  )
}
