import { z } from 'zod'
import { toLatinDigits } from '../digits'
import { nameSchema } from './common'

export const SHARE_EXPIRY = { '1h': 3_600_000, '24h': 86_400_000, '7d': 7 * 86_400_000 } as const

export const createShareSchema = z.object({
  memberId: z.string().uuid(),
  recordIds: z.array(z.string().uuid()).min(1).max(100),
  includeSummary: z.boolean(),
  expiresIn: z.enum(['1h', '24h', '7d']),
})
export type CreateShareInput = z.infer<typeof createShareSchema>

/** Any reachable number: BD mobile, landline or abroad — digits, spaces, dashes and a leading +. */
export const emergencyPhoneSchema = z
  .string()
  .transform((s) => toLatinDigits(s).trim())
  .refine((s) => /^\+?[0-9][0-9 -]{4,18}[0-9]$/.test(s), 'PHONE_INVALID')

export const emergencyContactSchema = z.object({
  name: nameSchema,
  relation: z.string().trim().max(40),
  phone: emergencyPhoneSchema,
})

export const updateEmergencySchema = z.object({
  contacts: z.array(emergencyContactSchema).max(3).optional(),
  note: z.string().trim().max(300).nullable().optional(),
  showPhoto: z.boolean().optional(),
  medicinesOverride: z.array(z.string().trim().min(1).max(120)).max(20).nullable().optional(),
})
export type UpdateEmergencyInput = z.infer<typeof updateEmergencySchema>
