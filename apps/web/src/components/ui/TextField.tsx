import type { InputHTMLAttributes, ReactNode, Ref } from 'react'
import { cn } from '~/lib/cn'
import { Field, type FieldChrome, inputClass } from './Field'

export type TextFieldProps = FieldChrome &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
    leading?: ReactNode
    ref?: Ref<HTMLInputElement>
  }

export function TextField({ label, hint, error, optionalLabel, leading, className, ref, ...input }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      {({ id, describedBy, invalid }) =>
        leading ? (
          <div className="relative">
            <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-2">
              {leading}
            </span>
            <input
              ref={ref}
              id={id}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
              className={cn(inputClass(invalid), 'pl-11')}
              {...input}
            />
          </div>
        ) : (
          <input
            ref={ref}
            id={id}
            aria-describedby={describedBy}
            aria-invalid={invalid || undefined}
            className={inputClass(invalid)}
            {...input}
          />
        )
      }
    </Field>
  )
}
