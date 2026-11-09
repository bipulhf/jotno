import { zodResolver } from '@hookform/resolvers/zod'
import {
  type FieldErrors,
  type FieldValues,
  type Path,
  type Resolver,
  type UseFormProps,
  type UseFormReturn,
  useForm,
} from 'react-hook-form'
import type { z } from 'zod'
import { ApiError } from './api'

/** react-hook-form + shared zod schema; validates on blur and submit (02 §4.4). */
export function useZodForm<S extends z.ZodType<FieldValues, FieldValues>>(
  schema: S,
  props: Omit<UseFormProps<z.input<S>, unknown, z.output<S>>, 'resolver'> = {},
) {
  return useForm<z.input<S>, unknown, z.output<S>>({
    resolver: zodResolver(schema) as unknown as Resolver<z.input<S>, unknown, z.output<S>>,
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    shouldFocusError: true,
    ...props,
  })
}

/** Field error text: messages are error codes from shared schemas. */
export function fieldError(errors: FieldErrors, name: string, t: (k: string) => string): string | undefined {
  const parts = name.split('.')
  let cur: unknown = errors
  for (const p of parts) cur = (cur as Record<string, unknown> | undefined)?.[p]
  const msg = (cur as { message?: string } | undefined)?.message
  if (!msg) return undefined
  return /^[A-Z_]+$/.test(msg) ? t(`errors.${msg}`) : msg
}

/** Put a server-side field error on the form; returns true when handled. */
export function applyServerError<T extends FieldValues>(form: UseFormReturn<T, unknown, unknown>, e: unknown): boolean {
  if (e instanceof ApiError && e.field) {
    form.setError(e.field as Path<T>, { type: 'server', message: e.code }, { shouldFocus: true })
    return true
  }
  return false
}
