import { Eye, EyeOff } from 'lucide-react'
import { type InputHTMLAttributes, type Ref, useState } from 'react'
import { useT } from '~/i18n/context'
import { cn } from '~/lib/cn'
import { Field, type FieldChrome, inputClass } from './Field'

export type PasswordFieldProps = FieldChrome &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> & {
    ref?: Ref<HTMLInputElement>
    /** Strength label + level 0–4 shown under the field (sign-up / new password). */
    strength?: { level: number; label: string } | null
  }

export function PasswordField({
  label,
  hint,
  error,
  optionalLabel,
  className,
  ref,
  strength,
  ...input
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const t = useT()
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      {({ id, describedBy, invalid }) => (
        <>
          <div className="relative">
            <input
              ref={ref}
              id={id}
              type={visible ? 'text' : 'password'}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              className={cn(inputClass(invalid), 'pr-14')}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              {...input}
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? t('action.hidePassword') : t('action.showPassword')}
              aria-pressed={visible}
              className="press absolute inset-y-0 right-0 inline-flex w-12 items-center justify-center rounded-r-input text-ink-2"
            >
              {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
            </button>
          </div>
          {strength ? (
            <div className="flex items-center gap-2" aria-live="polite">
              <div className="flex flex-1 gap-1" aria-hidden>
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      'h-1.5 flex-1 rounded-full',
                      i <= strength.level
                        ? strength.level <= 1
                          ? 'bg-high'
                          : strength.level === 2
                            ? 'bg-amber'
                            : 'bg-success'
                        : 'bg-sunken',
                    )}
                  />
                ))}
              </div>
              <span className="text-sm text-ink-2">{strength.label}</span>
            </div>
          ) : null}
        </>
      )}
    </Field>
  )
}
