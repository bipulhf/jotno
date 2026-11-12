import { z } from 'zod'
import { toLatinDigits } from '../digits'
import { emailSchema, localeSchema, nameSchema, passwordSchema, phoneSchema } from './common'

/** Six-digit SMS code; Bangla digits are accepted. */
export const smsCodeSchema = z
  .string()
  .transform((v) => toLatinDigits(v).replace(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/, 'CODE_INVALID'))

export const SignupInput = z.object({
  name: nameSchema,
  phone: phoneSchema,
  password: passwordSchema,
  email: z.union([emailSchema, z.literal('')]).optional(),
  consentTerms: z.literal(true, { message: 'VALIDATION_FAILED' }),
  consentAi: z.literal(true, { message: 'VALIDATION_FAILED' }),
  locale: localeSchema.default('bn'),
  /** Sent on the second step, when the server asked for the SMS code. */
  code: smsCodeSchema.optional(),
})
export type SignupInput = z.input<typeof SignupInput>

export const LoginInput = z.object({
  phone: phoneSchema,
  password: z.string().min(1, 'VALIDATION_FAILED').max(200),
  remember: z.boolean().default(true),
})
export type LoginInput = z.input<typeof LoginInput>

export const ChangePasswordInput = z.object({
  currentPassword: z.string().min(1, 'VALIDATION_FAILED').max(200),
  newPassword: passwordSchema,
  signOutOthers: z.boolean().default(true),
})
export type ChangePasswordInput = z.input<typeof ChangePasswordInput>

export const ForgotInput = z.object({ phone: phoneSchema })
export const ResetInput = z.object({ token: z.string().min(10).max(200), password: passwordSchema })
export const VerifyEmailInput = z.object({ token: z.string().min(10).max(200) })
export const ResetBySmsInput = z.object({ phone: phoneSchema, code: smsCodeSchema, password: passwordSchema })
export const EmailInput = z.object({ email: emailSchema, password: z.string().min(1, 'VALIDATION_FAILED').max(200) })

export const PreferencesInput = z
  .object({
    locale: localeSchema,
    theme: z.enum(['system', 'light', 'dark']),
    textSize: z.enum(['default', 'large']),
    name: nameSchema,
  })
  .partial()
export type PreferencesInput = z.input<typeof PreferencesInput>

/** 0–4 strength score for the meter (length + variety). Not a gate; the gate is min 8 chars. */
export function passwordStrength(pw: string): number {
  if (pw.length < 8) return pw.length === 0 ? 0 : 1
  let score = 1
  if (pw.length >= 12) score++
  const classes = [/[a-z]/, /[A-Z]/, /[0-9০-৯]/, /[^A-Za-z0-9০-৯]/].filter((re) => re.test(pw)).length
  if (classes >= 2) score++
  if (classes >= 3) score++
  if (/^(.)\1+$/.test(pw) || /^(?:0123|1234|password|abcd)/i.test(pw)) score = Math.min(score, 1)
  return Math.min(4, score)
}
