import { z } from 'zod'
import { isIsoDate } from '../dates'
import { toLatinDigits } from '../digits'
import { parseBdPhone } from '../phone'

/** Bangladeshi mobile → E.164. Error message is an error code (translated by the web app). */
export const phoneSchema = z.string().transform((raw, ctx) => {
  const r = parseBdPhone(raw)
  if (!r.ok) {
    ctx.addIssue({ code: 'custom', message: 'PHONE_INVALID' })
    return z.NEVER
  }
  return r.e164
})

export const passwordSchema = z.string().min(8, 'PASSWORD_TOO_WEAK').max(200, 'PASSWORD_TOO_WEAK')

export const isoDateSchema = z.string().refine(isIsoDate, 'VALIDATION_FAILED')

export const emailSchema = z.string().trim().toLowerCase().email('VALIDATION_FAILED').max(200)

export const nameSchema = z.string().trim().min(1, 'VALIDATION_FAILED').max(80, 'VALIDATION_FAILED')

export const uuidSchema = z.string().uuid()

/** Accepts both digit systems for numeric text inputs. */
export const latinDigitsString = z.string().transform((s) => toLatinDigits(s).trim())

export const localeSchema = z.enum(['bn', 'en'])
