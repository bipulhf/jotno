import { families, members, users } from '@jotno/db/schema/identity'
import { clock } from '@jotno/shared/clock'
import { parseBdPhone } from '@jotno/shared/phone'
import type { BloodGroup, Relation, Sex } from '@jotno/shared/schemas/family'
import type { Allergy, Condition } from '@jotno/shared/types/api'
import { hashPassword } from '../auth/password'
import { db } from '../db'

/** Every seeded login uses this password. */
export const SEED_PASSWORD = 'test-pass-1234'
let seedHash: Promise<string> | null = null
const passwordHash = () => {
  if (!seedHash) seedHash = hashPassword(SEED_PASSWORD)
  return seedHash
}

export type SeededMember = { memberId: string; userId: string | null; phone: string | null; name: string }

export async function seedUserWithFamily(opts: {
  name: string
  phone: string
  familyName: string
  displayName?: string
  locale?: 'bn' | 'en'
  sex?: Sex
  dob?: string
  email?: string
}): Promise<SeededMember & { familyId: string }> {
  const phone = parseBdPhone(opts.phone)
  if (!phone.ok) throw new Error(`bad seed phone ${opts.phone}`)
  const now = clock.now()
  const [u] = await db()
    .insert(users)
    .values({
      phone: phone.e164,
      name: opts.name,
      email: opts.email ?? null,
      emailVerifiedAt: opts.email ? now : null,
      passwordHash: await passwordHash(),
      locale: opts.locale ?? 'bn',
      consentTermsAt: now,
      consentAiAt: now,
    })
    .returning({ id: users.id })
  const [f] = await db()
    .insert(families)
    .values({ name: opts.familyName, ownerUserId: u?.id ?? null })
    .returning({ id: families.id })
  const [m] = await db()
    .insert(members)
    .values({
      familyId: f?.id ?? '',
      userId: u?.id ?? null,
      role: 'owner',
      displayName: opts.displayName ?? opts.name,
      relation: 'self',
      sex: opts.sex ?? null,
      dob: opts.dob ?? null,
      colorIndex: 0,
    })
    .returning({ id: members.id })
  return {
    familyId: f?.id ?? '',
    memberId: m?.id ?? '',
    userId: u?.id ?? null,
    phone: phone.e164,
    name: opts.displayName ?? opts.name,
  }
}

export async function seedMember(
  familyId: string,
  opts: {
    displayName: string
    relation: Relation
    colorIndex: number
    login?: {
      name: string
      phone: string
      role: 'admin' | 'member'
      mustChangePassword?: boolean
      locale?: 'bn' | 'en'
    }
    sex?: Sex
    dob?: string
    approxBirthYear?: number
    bloodGroup?: BloodGroup
    allergies?: Allergy[]
    conditions?: Condition[]
  },
): Promise<SeededMember> {
  let userId: string | null = null
  let phoneE164: string | null = null
  if (opts.login) {
    const phone = parseBdPhone(opts.login.phone)
    if (!phone.ok) throw new Error(`bad seed phone ${opts.login.phone}`)
    phoneE164 = phone.e164
    const now = clock.now()
    const [u] = await db()
      .insert(users)
      .values({
        phone: phone.e164,
        name: opts.login.name,
        passwordHash: await passwordHash(),
        mustChangePassword: opts.login.mustChangePassword ?? false,
        locale: opts.login.locale ?? 'bn',
        consentTermsAt: now,
        consentAiAt: now,
      })
      .returning({ id: users.id })
    userId = u?.id ?? null
  }
  const [m] = await db()
    .insert(members)
    .values({
      familyId,
      userId,
      role: opts.login ? opts.login.role : 'profile',
      displayName: opts.displayName,
      relation: opts.relation,
      colorIndex: opts.colorIndex,
      sex: opts.sex ?? null,
      dob: opts.dob ?? null,
      approxBirthYear: opts.approxBirthYear ?? null,
      bloodGroup: opts.bloodGroup ?? 'unknown',
      allergies: opts.allergies ?? [],
      conditions: opts.conditions ?? [],
    })
    .returning({ id: members.id })
  return { memberId: m?.id ?? '', userId, phone: phoneE164, name: opts.displayName }
}
