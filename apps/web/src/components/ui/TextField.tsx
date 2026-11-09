import type { InputHTMLAttributes, Ref } from 'react'
import { Field, type FieldChrome, inputClass } from './Field'

export type TextFieldProps = FieldChrome &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { ref?: Ref<HTMLInputElement> }

export function TextField({ label, hint, error, optionalLabel, className, ref, ...input }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      {({ id, describedBy, invalid }) => (
        <input
          ref={ref}
          id={id}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={inputClass(invalid)}
          {...input}
        />
      )}
    </Field>
  )
}
