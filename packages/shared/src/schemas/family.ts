import { z } from 'zod'
import { isoDateSchema, nameSchema, phoneSchema } from './common'

export const RELATIONS = [
  'self',
  'spouse',
  'father',
  'mother',
  'son',
  'daughter',
  'brother',
  'sister',
  'grandfather',
  'grandmother',
  'father_in_law',
  'mother_in_law',
  'other',
] as const
export type Relation = (typeof RELATIONS)[number]
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] as const
export type BloodGroup = (typeof BLOOD_GROUPS)[number]
export const SEXES = ['male', 'female', 'other'] as const
export type Sex = (typeof SEXES)[number]
export type Role = 'owner' | 'admin' | 'member' | 'profile'

const currentYear = new Date().getUTCFullYear()

export const AllergySchema = z.object({
  name: z.string().trim().min(1, 'VALIDATION_FAILED').max(80),
  drugId: z.string().uuid().nullable().optional(),
  reaction: z.string().trim().max(120).nullable().optional(),
  severity: z.enum(['mild', 'moderate', 'severe']).default('moderate'),
})
export const ConditionSchema = z.object({
  name: z.string().trim().min(1, 'VALIDATION_FAILED').max(80),
  sinceYear: z
    .number()
    .int()
    .min(1900)
    .max(currentYear + 1)
    .nullable()
    .optional(),
  note: z.string().trim().max(200).nullable().optional(),
})

const memberBasics = {
  name: nameSchema,
  relation: z.enum(RELATIONS),
  dob: isoDateSchema.nullable().optional(),
  approxAge: z.number().int().min(0).max(120).nullable().optional(),
  sex: z.enum(SEXES).nullable().optional(),
}

export const AddMemberInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('profile'), ...memberBasics }),
  z.object({ kind: z.literal('login'), ...memberBasics, phone: phoneSchema }),
])
export type AddMemberInput = z.input<typeof AddMemberInput>

export const UpdateMemberInput = z
  .object({
    name: nameSchema,
    relation: z.enum(RELATIONS),
    dob: isoDateSchema.nullable(),
    approxAge: z.number().int().min(0).max(120).nullable(),
    sex: z.enum(SEXES).nullable(),
    bloodGroup: z.enum(BLOOD_GROUPS),
    heightCm: z.number().min(30).max(250).nullable(),
    weightKg: z.number().min(1).max(300).nullable(),
    allergies: z.array(AllergySchema).max(30),
    conditions: z.array(ConditionSchema).max(30),
    colorIndex: z.number().int().min(0).max(15),
  })
  .partial()
export type UpdateMemberInput = z.input<typeof UpdateMemberInput>

export const UpgradeMemberInput = z.object({ phone: phoneSchema })
export const RoleInput = z.object({ role: z.enum(['admin', 'member']) })
export const TransferOwnershipInput = z.object({ memberId: z.string().uuid() })

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'VALIDATION_FAILED')
export const UpdateFamilyInput = z
  .object({
    name: z.string().trim().min(1, 'VALIDATION_FAILED').max(80),
    reminderSlots: z.object({ morning: hhmm, noon: hhmm, evening: hhmm, night: hhmm }),
  })
  .partial()

/** Default family name in the sign-up language. */
export function defaultFamilyName(name: string, locale: 'bn' | 'en'): string {
  const first = name.trim().split(/\s+/)[0] ?? name
  return locale === 'bn' ? `${first}-এর পরিবার` : `${first}'s family`
}
