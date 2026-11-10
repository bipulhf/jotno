import { z } from 'zod'
import { toLatinDigits } from '../digits'
import { phoneSchema } from './common'

/** bKash TrxID: 10 letters/digits, stored upper-case (01 §12.2). */
export const trxIdSchema = z
  .string()
  .transform((s) => toLatinDigits(s).replace(/\s+/g, '').toUpperCase())
  .refine((s) => /^[A-Z0-9]{10}$/.test(s), 'TRXID_INVALID')

export const paymentRequestSchema = z.object({
  planCode: z.string().min(1).max(20),
  period: z.enum(['month', 'year']),
  trxId: trxIdSchema,
  senderPhone: phoneSchema,
  amountBdt: z.number().positive().max(1_000_000),
})
export type PaymentRequestInput = z.input<typeof paymentRequestSchema>

export const exportRequestSchema = z.object({ scope: z.enum(['self', 'family']) })

/** "Type the name to confirm" (01 §3.8/§3.9). */
export const typedConfirmSchema = z.object({ confirm: z.string().trim().min(1).max(120) })
