import type { InputHTMLAttributes, Ref } from 'react'
import { cn } from '~/lib/cn'
import { Field, type FieldChrome, inputClass } from './Field'

export type PhoneFieldProps = FieldChrome &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> & { ref?: Ref<HTMLInputElement> }

/** Bangladeshi mobile input: "+880" shown as a static adornment; accepts 11 digits in either script. */
export function PhoneField({ label, hint, error, optionalLabel, className, ref, ...input }: PhoneFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      {({ id, describedBy, invalid }) => (
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-ink-2 tabular"
          >
            +880
          </span>
          <input
            ref={ref}
            id={id}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={cn(inputClass(invalid), 'pl-16 tabular')}
            {...input}
          />
        </div>
      )}
    </Field>
  )
}
