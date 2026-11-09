import type { Ref, TextareaHTMLAttributes } from 'react'
import { cn } from '~/lib/cn'
import { Field, type FieldChrome, inputClass } from './Field'

export type TextAreaProps = FieldChrome &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & { ref?: Ref<HTMLTextAreaElement> }

export function TextArea({ label, hint, error, optionalLabel, className, ref, rows = 3, ...input }: TextAreaProps) {
  return (
    <Field label={label} hint={hint} error={error} optionalLabel={optionalLabel} className={className}>
      {({ id, describedBy, invalid }) => (
        <textarea
          ref={ref}
          id={id}
          rows={rows}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(inputClass(invalid), 'py-3')}
          {...input}
        />
      )}
    </Field>
  )
}
